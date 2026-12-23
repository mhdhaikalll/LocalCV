import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createWorkspace, fromPlain, getResume, resolveResume, setText, toPlain, updateContact, type Workspace } from "@/lib/model";
import { LEGACY_STORAGE_PAYLOAD } from "@/lib/schema/legacy-payload.fixture";
import { createIndexedDbStorage, SNAPSHOT_LIMIT, StorageConflictError, type WorkspaceStorage } from "./workspace-storage";
import { createWorkspaceStore, MERGE_MS } from "./workspace-store";

const V1_KEY = "rm.resume.v1";
const V1_RAW = JSON.stringify(LEGACY_STORAGE_PAYLOAD);
let dbName = "";
let count = 0;

beforeEach(() => {
  dbName = `test-${++count}`;
  localStorage.clear();
});

const storage = () => createIndexedDbStorage(dbName);
const open = async (options: Parameters<typeof createWorkspaceStore>[0] = {}) => {
  const store = createWorkspaceStore({ storage: storage(), saveDelay: 0, ...options });
  await store.getState().init();
  return store;
};
type Store = Awaited<ReturnType<typeof open>>;
const name = (store: Store) => store.getState().workspace?.profile.contact.name;
const rename = (store: Store, value: string, merge?: string) =>
  store.getState().apply((ws) => updateContact(ws, { name: value }), { merge });

describe("first load", () => {
  it("migrates v1 once and leaves its key byte-identical", async () => {
    localStorage.setItem(V1_KEY, V1_RAW);
    const writes = vi.spyOn(Storage.prototype, "setItem");
    const removes = vi.spyOn(Storage.prototype, "removeItem");
    const first = await open();
    expect(name(first)).toBe("Priya Raman");
    expect(first.getState().save.status).toBe("saved");

    rename(first, "Renamed in v2");
    await first.getState().flush();
    const second = await open();
    expect(name(second)).toBe("Renamed in v2");
    expect(second.getState().workspace).toEqual(first.getState().workspace);
    expect(localStorage.getItem(V1_KEY)).toBe(V1_RAW);
    expect(writes).not.toHaveBeenCalled();
    expect(removes).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it("migrates once when two tabs open together", async () => {
    localStorage.setItem(V1_KEY, V1_RAW);
    const [a, b] = await Promise.all([open(), open()]);
    expect(a.getState().workspace).toEqual(b.getState().workspace);
    expect([a, b].map((s) => s.getState().save.status)).toEqual(["saved", "saved"]);
  });

  it("starts empty for a new visitor or unreadable v1 data", async () => {
    localStorage.setItem(V1_KEY, "{broken");
    const store = await open();
    expect(store.getState()).toMatchObject({ status: "ready", save: { status: "saved" } });
    expect(name(store)).toBe("");
    expect(localStorage.getItem(V1_KEY)).toBe("{broken");
  });

  it("refuses to replace saved data it cannot read", async () => {
    const future = { version: 3, secret: "keep me" };
    await storage().save(future as unknown as Workspace, 0);
    const store = await open();
    expect(store.getState()).toMatchObject({ status: "failed", workspace: null });
    rename(store, "x");
    await store.getState().flush();
    expect((await storage().load())?.workspace).toEqual(future);
  });
});

describe("saving", () => {
  const failing = (error: Error): WorkspaceStorage => ({ ...storage(), save: () => Promise.reject(error) });

  it("saves edits by itself", async () => {
    const store = await open();
    rename(store, "Auto");
    expect(store.getState().save.status).toBe("saving");
    await vi.waitFor(() => expect(store.getState().save.status).toBe("saved"));
    expect(name(await open())).toBe("Auto");
  });

  it("reports full storage, keeps the edit, and recovers on retry", async () => {
    const real = storage();
    const save = vi.fn(real.save);
    const store = await open({ storage: { ...real, save } });
    save.mockRejectedValueOnce(new DOMException("full", "QuotaExceededError"));
    rename(store, "Kept");
    await store.getState().flush();
    expect(store.getState().save).toEqual({ status: "error", reason: "full" });
    expect(name(store)).toBe("Kept");
    await store.getState().retrySave();
    expect(store.getState().save.status).toBe("saved");
    expect(name(await open())).toBe("Kept");
  });

  it("still works in memory when storage is blocked", async () => {
    localStorage.setItem(V1_KEY, V1_RAW);
    const store = await open({
      storage: { ...failing(new Error("denied")), load: () => Promise.reject(new Error("denied")) },
    });
    expect(store.getState()).toMatchObject({ status: "ready", save: { status: "error", reason: "unavailable" } });
    rename(store, "In memory");
    expect(name(store)).toBe("In memory");
  });

  it("writes an edit made while another save is running", async () => {
    const store = await open();
    rename(store, "One");
    const saving = store.getState().flush();
    rename(store, "Two");
    await saving;
    await store.getState().flush();
    expect(name(await open())).toBe("Two");
    expect(store.getState().save.status).toBe("saved");
  });
});

describe("closing the page with unsaved edits", () => {
  /** A page that dies: normal saves never finish, only the pending copy lands. */
  const closeWith = async (value: string) => {
    const real = storage();
    const page = await open({ storage: { ...real, save: () => new Promise(() => {}) }, saveDelay: 60_000 });
    rename(page, value);
    window.dispatchEvent(new Event("pagehide"));
  };

  it("recovers them on the next load, once", async () => {
    await (await open()).getState().flush();
    await closeWith("Last words");
    const next = await open();
    expect(name(next)).toBe("Last words");
    expect(next.getState().save.status).toBe("saved");
    expect(await storage().listPending()).toEqual([]);
    expect(await next.getState().listSnapshots()).toEqual([]);
  });

  it("keeps newer work and turns the older edits into a snapshot", async () => {
    const other = await open();
    await closeWith("Old edit");
    rename(other, "Newer");
    await other.getState().flush();
    const next = await open();
    expect(name(next)).toBe("Newer");
    const [snapshot] = await next.getState().listSnapshots();
    expect(snapshot.reason).toBe("Unsaved changes from a closed tab");
    await next.getState().restoreSnapshot(snapshot.id);
    expect(name(next)).toBe("Old edit");
  });

  it("drops the copy when the page lives on and saves normally", async () => {
    const store = await open({ saveDelay: 60_000 });
    rename(store, "Kept open");
    window.dispatchEvent(new Event("pagehide"));
    await store.getState().flush();
    expect(await storage().listPending()).toEqual([]);
  });

  it("leaves nothing behind when everything is saved", async () => {
    await open();
    window.dispatchEvent(new Event("pagehide"));
    expect(await storage().listPending()).toEqual([]);
  });
});

describe("two tabs", () => {
  const conflict = async () => {
    const mine = await open();
    const theirs = await open();
    rename(theirs, "Theirs");
    await theirs.getState().flush();
    rename(mine, "Mine");
    await mine.getState().flush();
    expect(mine.getState().save.status).toBe("conflict");
    expect(name(await open())).toBe("Theirs");
    return mine;
  };

  it("never silently overwrites the other tab, and can load its version", async () => {
    const mine = await conflict();
    await mine.getState().resolveConflict("reload");
    expect(name(mine)).toBe("Theirs");
    const [snapshot] = await mine.getState().listSnapshots();
    await mine.getState().restoreSnapshot(snapshot.id);
    expect(name(mine)).toBe("Mine");
  });

  it("can keep this tab's version, with a copy of the other", async () => {
    const mine = await conflict();
    await mine.getState().resolveConflict("overwrite");
    expect(mine.getState().save.status).toBe("saved");
    expect(name(await open())).toBe("Mine");
    expect((await mine.getState().listSnapshots())[0].reason).toBe("Changes from another tab");
  });

  it("rejects a stale revision at the storage level", async () => {
    const db = storage();
    await db.save(createWorkspace(), 0);
    await expect(db.save(createWorkspace(), 0)).rejects.toBeInstanceOf(StorageConflictError);
  });
});

describe("undo", () => {
  it("merges typing with the same key, until a pause or another field", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const store = await open();
    for (const text of ["A", "Ai", "Ain"]) rename(store, text, "contact.name");
    expect(store.getState().past).toHaveLength(1);
    vi.setSystemTime(Date.now() + MERGE_MS + 1);
    rename(store, "Aina", "contact.name");
    store.getState().apply((ws) => updateContact(ws, { phone: "0" }), { merge: "contact.phone" });
    expect(store.getState().past).toHaveLength(3);
    store.getState().undo();
    store.getState().undo();
    expect(name(store)).toBe("Ain");
    store.getState().undo();
    expect(name(store)).toBe("");
    store.getState().redo();
    expect(name(store)).toBe("Ain");
    vi.useRealTimers();
  });

  it("covers profile and resume together, and is saved", async () => {
    localStorage.setItem(V1_KEY, V1_RAW);
    const store = await open();
    const before = store.getState().workspace!;
    const summary = before.profile.sections.find((s) => s.role === "summary")!.items[0].id;
    store.getState().apply((ws) => {
      updateContact(ws, { name: "New" });
      setText(ws, ws.activeResumeId, summary, fromPlain("New summary"));
    });
    const ws = store.getState().workspace!;
    const [section] = resolveResume(ws.profile, getResume(ws, ws.activeResumeId)!).sections;
    expect(section.kind === "text" && toPlain(section.items[0].text)).toBe("New summary");
    store.getState().undo();
    await store.getState().flush();
    expect(store.getState().workspace).toEqual(before);
    expect((await open()).getState().workspace).toEqual(before);
  });

  it("shares unchanged parts between history entries", async () => {
    const store = await open();
    const { sections } = store.getState().workspace!.profile;
    rename(store, "x");
    expect(store.getState().workspace!.profile.sections).toBe(sections);
  });

  it("records nothing for an edit that changes nothing", async () => {
    const store = await open();
    store.getState().apply(() => {});
    expect(store.getState().past).toHaveLength(0);
  });
});

describe("snapshots and import", () => {
  it("keeps only the newest snapshots", async () => {
    const db = storage();
    for (let i = 0; i < SNAPSHOT_LIMIT + 3; i++) await db.addSnapshot(`s${i}`, {});
    const list = await db.listSnapshots();
    expect(list).toHaveLength(SNAPSHOT_LIMIT);
    expect(list[0].reason).toBe(`s${SNAPSHOT_LIMIT + 2}`);
  });

  it("imports a v1 backup as one undoable step, with a snapshot first", async () => {
    const store = await open();
    rename(store, "Before");
    const { document, settings } = LEGACY_STORAGE_PAYLOAD.state;
    const file = JSON.stringify({ format: "resume-maker", version: 1, document, settings });
    expect(await store.getState().importBackup(file)).toEqual({ ok: true });
    expect(name(store)).toBe("Priya Raman");
    expect((await store.getState().listSnapshots())[0].reason).toBe("Before import");
    store.getState().undo();
    expect(name(store)).toBe("Before");
  });

  it("changes nothing when the file is bad", async () => {
    const store = await open();
    const before = store.getState().workspace;
    expect((await store.getState().importBackup("{}")).ok).toBe(false);
    expect(store.getState().workspace).toBe(before);
    expect(await store.getState().listSnapshots()).toEqual([]);
  });
});

describe("data from the previous editor", () => {
  const V1_LATER = V1_RAW.replace("Priya Raman", "Priya Later");

  it("says nothing while it is unchanged", async () => {
    localStorage.setItem(V1_KEY, V1_RAW);
    await open();
    const again = await open();
    expect(again.getState().previousEditorCopy).toBeNull();
    expect(await again.getState().listSnapshots()).toEqual([]);
  });

  it("keeps a copy when it was used again, says so once, and can open it", async () => {
    localStorage.setItem(V1_KEY, V1_RAW);
    const first = await open();
    rename(first, "Mine");
    await first.getState().flush();

    localStorage.setItem(V1_KEY, V1_LATER);
    const store = await open();
    expect(name(store)).toBe("Mine");
    const id = store.getState().previousEditorCopy!;
    expect((await store.getState().listSnapshots())[0]).toMatchObject({ id, reason: "From the previous editor" });
    expect(await store.getState().restoreSnapshot(id)).toBe(true);
    expect(name(store)).toBe("Priya Later");
    store.getState().undo();
    expect(name(store)).toBe("Mine");

    expect((await open()).getState().previousEditorCopy).toBeNull();
    expect(localStorage.getItem(V1_KEY)).toBe(V1_LATER);
  });

  it("is simply opened when nothing was written here yet", async () => {
    expect(name(await open())).toBe("");
    localStorage.setItem(V1_KEY, V1_RAW);
    const store = await open();
    expect(name(store)).toBe("Priya Raman");
    expect(store.getState().previousEditorCopy).toBeNull();
    expect(name(await open())).toBe("Priya Raman");
  });
});

describe("saved data that cannot be read", () => {
  const damaged = { version: 3, secret: "keep me" };
  const openDamaged = async () => {
    await storage().save(damaged as unknown as Workspace, 0);
    return open();
  };

  it("can be downloaded as it is", async () => {
    const store = await openDamaged();
    expect(JSON.parse((await store.getState().readUnreadable())!)).toEqual(damaged);
  });

  it("is kept when starting blank or from the previous editor", async () => {
    localStorage.setItem(V1_KEY, V1_RAW);
    const store = await openDamaged();
    expect(store.getState().hasPreviousEditorData()).toBe(true);
    expect(await store.getState().startFrom("previous-editor")).toBe(true);
    expect(store.getState().status).toBe("ready");
    expect(name(store)).toBe("Priya Raman");
    expect((await store.getState().listSnapshots()).map(({ reason }) => reason)).toContain("Could not be opened");
    await store.getState().flush();
    expect(name(await open())).toBe("Priya Raman");
  });

  it("is not replaced when a copy of it cannot be kept", async () => {
    await storage().save(damaged as unknown as Workspace, 0);
    const store = await open({ storage: { ...storage(), addSnapshot: () => Promise.reject(new Error("full")) } });
    expect(await store.getState().startFrom("blank")).toBe(false);
    expect(store.getState().status).toBe("failed");
    expect((await storage().load())?.workspace).toEqual(damaged);
  });

  it("can be replaced by an earlier version", async () => {
    const id = await storage().addSnapshot("Before import", { ...createWorkspace() });
    const store = await openDamaged();
    expect(await store.getState().startFrom({ snapshot: id })).toBe(true);
    expect(store.getState().status).toBe("ready");
  });
});

it("replaces everything as one step that can be undone, with a copy first", async () => {
  const store = await open();
  rename(store, "Before");
  await store.getState().replaceWorkspace(createWorkspace(), "Before import");
  expect(name(store)).toBe("");
  expect((await store.getState().listSnapshots())[0].reason).toBe("Before import");
  store.getState().undo();
  expect(name(store)).toBe("Before");
});
