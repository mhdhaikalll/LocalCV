import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { Workspace } from "@/lib/model";

export interface StoredWorkspace {
  /** Unvalidated: the caller parses it. */
  workspace: unknown;
  revision: number;
}

export interface SnapshotInfo {
  id: number;
  reason: string;
  createdAt: string;
}

/** Work a closing page could not save in time. */
export interface PendingWorkspace {
  key: string;
  workspace: unknown;
  /** The revision it was based on. */
  base: number;
}

/** Another tab saved since this one last loaded or saved. */
export class StorageConflictError extends Error {
  constructor() {
    super("The workspace was changed in another tab.");
    this.name = "StorageConflictError";
  }
}

export interface WorkspaceStorage {
  load(): Promise<StoredWorkspace | null>;
  /**
   * Save and return the new revision. Rejects with `StorageConflictError` when
   * the stored revision is not `expected`; pass null to overwrite regardless.
   * Also clears the pending copy left under `pendingKey`, now out of date.
   */
  save(workspace: Workspace, expected: number | null, pendingKey?: string): Promise<number>;
  /**
   * Hand a copy to the browser before returning. A normal save needs several
   * asynchronous steps, and a page being closed does not live long enough to
   * finish them. Best effort: it cannot check for conflicts, so the next load
   * decides what to do with the copy.
   */
  savePending(pending: PendingWorkspace): void;
  listPending(): Promise<PendingWorkspace[]>;
  deletePending(key: string): Promise<void>;
  /** Returns the snapshot's id. */
  addSnapshot(reason: string, workspace: unknown): Promise<number>;
  /** Newest first. */
  listSnapshots(): Promise<SnapshotInfo[]>;
  getSnapshot(id: number): Promise<unknown>;
  /** Which state of the v1 data was last taken over, so later edits are noticed. */
  loadV1Mark(): Promise<string | null>;
  saveV1Mark(mark: string): Promise<void>;
}

export const SNAPSHOT_LIMIT = 20;

const DB_NAME = "resumelah";
const DB_VERSION = 1;
const CURRENT = "current";
const V1_MARK = "v1-mark";

interface Database extends DBSchema {
  workspace: { key: string; value: StoredWorkspace | { mark: string } };
  pending: { key: string; value: Omit<PendingWorkspace, "key"> };
  snapshots: {
    key: number;
    value: { reason: string; createdAt: string; workspace: unknown };
  };
}

function readCurrent(value: Database["workspace"]["value"] | undefined): StoredWorkspace | null {
  return value && "revision" in value ? value : null;
}

export function createIndexedDbStorage(name = DB_NAME): WorkspaceStorage {
  let connection: Promise<IDBPDatabase<Database>> | null = null;
  /** The open connection, for `savePending`, which cannot wait for one. */
  let ready: IDBPDatabase<Database> | null = null;
  const forget = () => {
    connection = null;
    ready = null;
  };

  const open = () => {
    if (!connection) {
      const opening = openDB<Database>(name, DB_VERSION, {
        upgrade(db) {
          db.createObjectStore("workspace");
          db.createObjectStore("pending");
          db.createObjectStore("snapshots", { autoIncrement: true });
        },
        // A newer build in another tab needs this connection out of the way.
        blocking(_current, _blocked, event) {
          (event.target as IDBDatabase).close();
          forget();
        },
        terminated: forget,
      });
      // A failed open must not be remembered, or every retry would fail too.
      opening.then((db) => {
        ready = db;
      }, forget);
      connection = opening;
    }
    return connection;
  };

  return {
    async load() {
      return readCurrent(await (await open()).get("workspace", CURRENT));
    },

    async save(workspace, expected, pendingKey) {
      // Reading and writing in one transaction makes the check atomic.
      const tx = (await open()).transaction(["workspace", "pending"], "readwrite");
      const current = tx.objectStore("workspace");
      const revision = readCurrent(await current.get(CURRENT))?.revision ?? 0;
      if (expected !== null && revision !== expected) {
        await tx.done;
        throw new StorageConflictError();
      }
      await Promise.all([
        current.put({ workspace, revision: revision + 1 }, CURRENT),
        pendingKey ? tx.objectStore("pending").delete(pendingKey) : undefined,
        tx.done,
      ]);
      return revision + 1;
    },

    savePending({ key, workspace, base }) {
      if (!ready) return;
      try {
        const tx = ready.transaction("pending", "readwrite");
        tx.store.put({ workspace, base }, key).catch(() => {});
        tx.done.catch(() => {});
        // Without an explicit commit the browser aborts it with the page.
        tx.commit();
      } catch {
        // The connection is closing; there is nothing left to try.
      }
    },

    async listPending() {
      const tx = (await open()).transaction("pending");
      const [keys, values] = await Promise.all([tx.store.getAllKeys(), tx.store.getAll()]);
      return keys.map((key, i) => ({ key, ...values[i] }));
    },

    async deletePending(key) {
      await (await open()).delete("pending", key);
    },

    async addSnapshot(reason, workspace) {
      const tx = (await open()).transaction("snapshots", "readwrite");
      const createdAt = new Date().toISOString();
      const added = tx.store.add({ reason, createdAt, workspace });
      const prune = tx.store.getAllKeys().then((keys) =>
        Promise.all(
          keys.slice(0, Math.max(0, keys.length - SNAPSHOT_LIMIT)).map((key) =>
            tx.store.delete(key),
          ),
        ),
      );
      const [id] = await Promise.all([added, prune, tx.done]);
      return id;
    },

    async listSnapshots() {
      const list: SnapshotInfo[] = [];
      const tx = (await open()).transaction("snapshots");
      let cursor = await tx.store.openCursor(null, "prev");
      while (cursor) {
        const { reason, createdAt } = cursor.value;
        list.push({ id: cursor.key, reason, createdAt });
        cursor = await cursor.continue();
      }
      return list;
    },

    async getSnapshot(id) {
      return (await (await open()).get("snapshots", id))?.workspace;
    },

    async loadV1Mark() {
      const value = await (await open()).get("workspace", V1_MARK);
      return value && "mark" in value ? value.mark : null;
    },

    async saveV1Mark(mark) {
      await (await open()).put("workspace", { mark }, V1_MARK);
    },
  };
}
