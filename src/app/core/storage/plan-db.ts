import { Injectable } from "@angular/core";

/** One stored plan: the household JSON as saved, migrated on read. */
export interface StoredPlan {
  id: string;
  /** The household, as plain JSON (validated and migrated by the engine on read). */
  data: unknown;
  /** Scenario forks (M4), plain JSON. */
  scenarios?: unknown;
  /** The plan is the untouched sample household or a copy of it. */
  sample?: boolean;
  updatedAt: number;
}

const DB_NAME = "wealthlab";
const STORE = "plans";
/**
 * IndexedDB version 10: the database was created by Dexie (its `version(1)` is IndexedDB version 10),
 * so plans saved before 1.0 open without an upgrade. The household format inside `data` is versioned
 * separately and migrated by the engine.
 */
const DB_VERSION = 10;

/** A request as a promise. */
function done<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed"));
  });
}

/**
 * Reads and writes plans in the browser's IndexedDB (one object store, plain API, no library on the
 * first load); nothing here talks to a network.
 */
@Injectable({ providedIn: "root" })
export class PlanDb {
  private db: Promise<IDBDatabase> | null = null;

  private open(): Promise<IDBDatabase> {
    this.db ??= new Promise((resolve, reject) => {
      if (typeof indexedDB === "undefined") {
        reject(new Error("IndexedDB is not available in this browser."));
        return;
      }
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: "id" }).createIndex("updatedAt", "updatedAt");
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("IndexedDB could not be opened"));
      request.onblocked = () => reject(new Error("IndexedDB is blocked by another tab."));
    });
    return this.db;
  }

  private async store(mode: IDBTransactionMode): Promise<IDBObjectStore> {
    return (await this.open()).transaction(STORE, mode).objectStore(STORE);
  }

  async get(id: string): Promise<StoredPlan | undefined> {
    return (await done((await this.store("readonly")).get(id))) as StoredPlan | undefined;
  }

  async put(plan: StoredPlan): Promise<void> {
    await done((await this.store("readwrite")).put(plan));
  }

  /** Deletes every plan this browser holds (Settings → Delete all data). */
  async clear(): Promise<void> {
    await done((await this.store("readwrite")).clear());
  }
}
