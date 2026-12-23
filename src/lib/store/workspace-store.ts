import { produce } from "immer";
import { create } from "zustand";
import {
  createWorkspace,
  isBlankWorkspace,
  migrateV1,
  parseBackup,
  parseV1Storage,
  repairWorkspace,
  WorkspaceSchema,
  type V1State,
  type Workspace,
} from "@/lib/model";
import { STORAGE_KEYS } from "@/lib/schema";
import { uuid } from "@/lib/uuid";
import {
  createIndexedDbStorage,
  StorageConflictError,
  type SnapshotInfo,
  type WorkspaceStorage,
} from "./workspace-storage";

export const HISTORY_LIMIT = 100;
/** Edits sharing a `merge` key closer together than this are one undo step. */
export const MERGE_MS = 800;
export const SAVE_DELAY_MS = 400;

export type SaveState =
  | { status: "saved" }
  | { status: "saving" }
  /** Changes are only in memory. The next edit, or `retrySave`, tries again. */
  | { status: "error"; reason: "full" | "unavailable" }
  /** Another tab saved first. Nothing is written until `resolveConflict`. */
  | { status: "conflict" };

/** What can be opened in place of saved data that cannot be read. */
export type RecoverySource = { snapshot: number } | "previous-editor" | "blank";

export interface WorkspaceState {
  /** `failed` means saved data exists but could not be read; it is left alone. */
  status: "loading" | "ready" | "failed";
  /** Null until `status` is `ready`. */
  workspace: Workspace | null;
  save: SaveState;
  /**
   * Set when the previous editor's data changed after it was taken over, for
   * example during a rollback. That copy is kept as this snapshot.
   */
  previousEditorCopy: number | null;
  past: Workspace[];
  future: Workspace[];

  /** Load, migrating v1 data on first use. Safe to call repeatedly. */
  init: () => Promise<void>;
  /**
   * Change the workspace, using the functions in `lib/model/edit`. Give typing a
   * `merge` key naming the field, so a burst becomes one undo step.
   */
  apply: (recipe: (draft: Workspace) => void, options?: { merge?: string }) => void;
  /** Switch resume. Not an edit, so it is saved but cannot be undone. */
  setActiveResume: (id: string) => void;
  undo: () => void;
  redo: () => void;

  /** Write pending changes now. */
  flush: () => Promise<void>;
  retrySave: () => Promise<void>;
  resolveConflict: (choice: "reload" | "overwrite") => Promise<void>;

  /** Take a snapshot before a large change. False when it could not be stored. */
  snapshot: (reason: string) => Promise<boolean>;
  listSnapshots: () => Promise<SnapshotInfo[]>;
  restoreSnapshot: (id: number) => Promise<boolean>;
  /** Replace everything from a backup file. Undoable, with a snapshot first. */
  importBackup: (text: string) => Promise<{ ok: true } | { ok: false; error: string }>;
  /** Replace everything. Undoable, with a snapshot first. */
  replaceWorkspace: (workspace: Workspace, reason: string) => Promise<void>;
  dismissPreviousEditorCopy: () => void;

  /** Only while `status` is `failed`: the saved data as it is, to keep or send. */
  readUnreadable: () => Promise<string | null>;
  /** Whether the previous editor's data can be opened. */
  hasPreviousEditorData: () => boolean;
  /**
   * Only while `status` is `failed`. The unreadable data is kept as a snapshot
   * first; when that is not possible nothing changes and this returns false.
   */
  startFrom: (source: RecoverySource) => Promise<boolean>;
}

export interface WorkspaceStoreOptions {
  storage?: WorkspaceStorage;
  /** Read-only access to v1 data. There is deliberately no way to write it. */
  readV1?: () => string | null;
  saveDelay?: number;
}

function readV1FromLocalStorage(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEYS.resume);
  } catch {
    return null;
  }
}

/** Tells two states of the v1 data apart. FNV-1a; a match only skips a notice. */
function markOf(v1: V1State): string {
  const text = JSON.stringify([v1.document, v1.settings, v1.jobDescription, v1.coverLetter]);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193) >>> 0;
  }
  return `${text.length}:${hash}`;
}

function migrateSafely(v1: V1State): Workspace | null {
  try {
    return migrateV1(v1);
  } catch {
    return null;
  }
}

function saveError(error: unknown): SaveState {
  if (error instanceof StorageConflictError) return { status: "conflict" };
  // By name, because a DOMException is not an `Error` instance everywhere.
  const full = (error as { name?: unknown } | null)?.name === "QuotaExceededError";
  return { status: "error", reason: full ? "full" : "unavailable" };
}

function parseWorkspace(value: unknown): Workspace | null {
  const parsed = WorkspaceSchema.safeParse(value);
  return parsed.success ? repairWorkspace(parsed.data) : null;
}

export function createWorkspaceStore({
  storage = createIndexedDbStorage(),
  readV1 = readV1FromLocalStorage,
  saveDelay = SAVE_DELAY_MS,
}: WorkspaceStoreOptions = {}) {
  /** Names this tab's pending copy, so tabs never overwrite each other's. */
  const tabKey = uuid();
  let initializing: Promise<void> | null = null;
  let revision = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let writing: Promise<void> | null = null;
  let lastEdit: { key: string; at: number } | null = null;

  return create<WorkspaceState>()((set, get) => {
    /** What storage holds, to tell whether there is anything to write. */
    let savedWorkspace: Workspace | null = null;

    const write = async (expected: number | null) => {
      const { workspace } = get();
      if (!workspace) return;
      try {
        revision = await storage.save(workspace, expected, tabKey);
        savedWorkspace = workspace;
        set({ save: { status: get().workspace === workspace ? "saved" : "saving" } });
      } catch (error) {
        set({ save: saveError(error) });
      }
    };

    /** `overwrite` replaces whatever is stored, to settle a conflict. */
    const flush = async (overwrite = false): Promise<void> => {
      clearTimeout(timer);
      timer = undefined;
      // One write at a time, so revisions stay in order.
      while (writing) await writing;
      const { workspace, save } = get();
      if (!workspace) return;
      if (!overwrite && (workspace === savedWorkspace || save.status === "conflict")) return;
      writing = write(overwrite ? null : revision).finally(() => {
        writing = null;
      });
      await writing;
    };

    const scheduleSave = () => {
      if (get().save.status === "conflict") return;
      set({ save: { status: "saving" } });
      clearTimeout(timer);
      timer = setTimeout(() => void flush(), saveDelay);
    };

    /** Every undoable change goes through here. */
    const commit = (next: Workspace, mergeKey?: string) => {
      const { workspace, past } = get();
      if (!workspace || next === workspace) return;
      const now = Date.now();
      const merge =
        mergeKey !== undefined && lastEdit?.key === mergeKey && now - lastEdit.at < MERGE_MS;
      lastEdit = mergeKey === undefined ? null : { key: mergeKey, at: now };
      set({
        workspace: next,
        // Whole workspaces, but immer shares everything unchanged between them,
        // so an entry costs only what the edit touched.
        past: merge ? past : [...past, workspace].slice(-HISTORY_LIMIT),
        future: [],
      });
      scheduleSave();
    };

    const adopt = (workspace: Workspace, storedRevision: number) => {
      revision = storedRevision;
      savedWorkspace = workspace;
      lastEdit = null;
      set({ status: "ready", workspace, past: [], future: [], save: { status: "saved" } });
    };

    /** True when stored data was found, readable or not. */
    const loadStored = async (): Promise<boolean> => {
      const stored = await storage.load();
      if (!stored) return false;
      const workspace = parseWorkspace(stored.workspace);
      if (workspace) adopt(workspace, stored.revision);
      else set({ status: "failed", workspace: null });
      return true;
    };

    /**
     * Pick up edits a closing page could not save. They continue from what is
     * stored when nothing was saved since; otherwise they become a snapshot, so
     * newer work is never replaced.
     */
    const recoverPending = async () => {
      const { workspace: stored } = get();
      if (!stored) return;
      for (const pending of await storage.listPending()) {
        const workspace = parseWorkspace(pending.workspace);
        if (workspace && JSON.stringify(workspace) !== JSON.stringify(stored)) {
          if (pending.base === revision && get().workspace === stored) {
            set({ workspace, save: { status: "saving" } });
            await flush();
            if (get().save.status !== "saved") return;
          } else {
            await storage.addSnapshot("Unsaved changes from a closed tab", workspace);
          }
        }
        await storage.deletePending(pending.key);
      }
    };

    /** Keep a copy of v1 data that changed since it was taken over, and say so. */
    const noticePreviousEditor = async () => {
      const v1 = parseV1Storage(readV1());
      if (!v1 || get().status !== "ready") return;
      const mark = markOf(v1);
      if ((await storage.loadV1Mark()) === mark) return;
      const workspace = migrateSafely(v1);
      const { workspace: current } = get();
      if (workspace && current && isBlankWorkspace(current)) {
        // Nothing was written here yet, so there is nothing to choose between.
        set({ workspace, save: { status: "saving" } });
        await flush();
      } else if (workspace && !isBlankWorkspace(workspace)) {
        const id = await storage.addSnapshot("From the previous editor", workspace);
        set({ previousEditorCopy: id });
      }
      await storage.saveV1Mark(mark);
    };

    const load = async () => {
      let failure: unknown;
      try {
        if (await loadStored()) {
          // Whatever happens here, the stored workspace is loaded and usable.
          await recoverPending().catch(() => {});
          await noticePreviousEditor().catch(() => {});
          return;
        }
      } catch (error) {
        failure = error;
      }

      // First visit, or storage is blocked: start from v1 data when there is any.
      const v1 = parseV1Storage(readV1());
      const workspace = v1 ? migrateSafely(v1) : createWorkspace();
      if (!workspace) {
        set({ status: "failed" });
        return;
      }
      set({ status: "ready", workspace });
      if (failure) {
        set({ save: saveError(failure) });
        return;
      }

      set({ save: { status: "saving" } });
      await flush();
      // Another tab migrated at the same moment; use its result.
      if (get().save.status === "conflict") await loadStored();
      if (v1) await storage.saveV1Mark(markOf(v1)).catch(() => {});
    };

    const snapshot = async (reason: string) => {
      const { workspace } = get();
      if (!workspace) return false;
      try {
        await storage.addSnapshot(reason, workspace);
        return true;
      } catch {
        return false;
      }
    };

    const replaceWorkspace = async (workspace: Workspace, reason: string) => {
      await snapshot(reason);
      commit(workspace);
    };

    return {
      status: "loading",
      workspace: null,
      save: { status: "saved" },
      previousEditorCopy: null,
      past: [],
      future: [],

      init: () => {
        if (!initializing) {
          initializing = load();
          if (typeof window !== "undefined") {
            // The last chances to save before a tab is closed or put to sleep.
            window.addEventListener("pagehide", () => {
              const { workspace } = get();
              if (workspace && workspace !== savedWorkspace) {
                storage.savePending({ key: tabKey, workspace, base: revision });
              }
            });
            window.document.addEventListener("visibilitychange", () => {
              if (window.document.visibilityState === "hidden") void flush();
            });
          }
        }
        return initializing;
      },

      apply: (recipe, options) => {
        const { workspace } = get();
        if (!workspace) return;
        commit(
          produce(workspace, (draft) => {
            recipe(draft);
          }),
          options?.merge,
        );
      },

      setActiveResume: (id) => {
        const { workspace } = get();
        if (!workspace || workspace.activeResumeId === id) return;
        if (!workspace.resumes.some((resume) => resume.id === id)) return;
        lastEdit = null;
        set({ workspace: { ...workspace, activeResumeId: id } });
        scheduleSave();
      },

      undo: () => {
        const { workspace, past, future } = get();
        const previous = past[past.length - 1];
        if (!workspace || !previous) return;
        lastEdit = null;
        set({ workspace: previous, past: past.slice(0, -1), future: [workspace, ...future] });
        scheduleSave();
      },

      redo: () => {
        const { workspace, past, future } = get();
        const next = future[0];
        if (!workspace || !next) return;
        lastEdit = null;
        set({ workspace: next, past: [...past, workspace], future: future.slice(1) });
        scheduleSave();
      },

      flush: () => flush(),
      retrySave: () => flush(),

      resolveConflict: async (choice) => {
        if (get().save.status !== "conflict") return;
        try {
          if (choice === "reload") {
            // Never discard this tab's edits without a copy of them.
            if (await snapshot("Before loading changes from another tab")) await loadStored();
            return;
          }
          const other = await storage.load();
          if (other) await storage.addSnapshot("Changes from another tab", other.workspace);
        } catch (error) {
          set({ save: saveError(error) });
          return;
        }
        set({ save: { status: "saving" } });
        await flush(true);
      },

      snapshot,

      listSnapshots: async () => {
        try {
          return await storage.listSnapshots();
        } catch {
          return [];
        }
      },

      restoreSnapshot: async (id) => {
        const restored = parseWorkspace(await storage.getSnapshot(id).catch(() => undefined));
        if (!restored) return false;
        await replaceWorkspace(restored, "Before going back to an earlier version");
        return true;
      },

      importBackup: async (text) => {
        const result = parseBackup(text);
        if (!result.ok) return result;
        await replaceWorkspace(result.workspace, "Before import");
        return { ok: true };
      },

      replaceWorkspace,
      dismissPreviousEditorCopy: () => set({ previousEditorCopy: null }),

      readUnreadable: async () => {
        const stored = await storage.load().catch(() => null);
        return stored ? JSON.stringify(stored.workspace, null, 2) : readV1();
      },

      hasPreviousEditorData: () => {
        const v1 = parseV1Storage(readV1());
        return v1 !== null && migrateSafely(v1) !== null;
      },

      startFrom: async (source) => {
        if (get().status !== "failed") return false;
        try {
          const v1 = parseV1Storage(readV1());
          const workspace =
            source === "blank"
              ? createWorkspace()
              : source === "previous-editor"
                ? v1 && migrateSafely(v1)
                : parseWorkspace(await storage.getSnapshot(source.snapshot));
          if (!workspace) return false;
          const unreadable = await storage.load();
          if (unreadable) await storage.addSnapshot("Could not be opened", unreadable.workspace);
          adopt(workspace, await storage.save(workspace, null));
          if (v1) await storage.saveV1Mark(markOf(v1));
          return true;
        } catch {
          return get().status === "ready";
        }
      },
    };
  });
}

/** The app's workspace. Call `init()` once on the client before using it. */
export const useWorkspaceStore = createWorkspaceStore();
