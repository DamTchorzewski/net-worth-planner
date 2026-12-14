import { Injectable } from "@angular/core";
import Dexie, { type Table } from "dexie";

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

/**
 * The browser database (IndexedDB through Dexie). Its schema version changes with a Dexie upgrade
 * step; the household format inside `data` is versioned separately and migrated by the engine.
 */
export class WealthLabDb extends Dexie {
  plans!: Table<StoredPlan, string>;

  constructor(name = "wealthlab") {
    super(name);
    this.version(1).stores({ plans: "id, updatedAt" });
  }
}

/** Reads and writes plans; nothing here talks to a network. */
@Injectable({ providedIn: "root" })
export class PlanDb {
  private db: WealthLabDb | null = null;

  private open(): WealthLabDb {
    this.db ??= new WealthLabDb();
    return this.db;
  }

  get(id: string): Promise<StoredPlan | undefined> {
    return this.open().plans.get(id);
  }

  async put(plan: StoredPlan): Promise<void> {
    await this.open().plans.put(plan);
  }

  /** Deletes every plan this browser holds (Settings → Delete all data). */
  async clear(): Promise<void> {
    await this.open().plans.clear();
  }
}
