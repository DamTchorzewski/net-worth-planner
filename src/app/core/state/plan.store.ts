import { computed, effect, inject, untracked } from "@angular/core";
import {
  type Account,
  type Household,
  type Liability,
  migrateHousehold,
  netWorthOn,
  parseHousehold,
  project,
  sampleHousehold,
  emptyHousehold,
  type Flow,
  type OneOffEvent,
  type Snapshot,
  taxPluginFor,
} from "@engine/index";
import {
  patchState,
  signalStore,
  withComputed,
  withHooks,
  withMethods,
  withState,
} from "@ngrx/signals";
import { I18n } from "../i18n/i18n";
import { PlanDb } from "../storage/plan-db";
import { Clock } from "./clock";

const PLAN_ID = "main";

interface PlanState {
  household: Household | null;
  status: "loading" | "ready" | "error";
  error: string | null;
  /** True until the first save after a change has finished. */
  saving: boolean;
  /** The plan is the sample household (a first visit or a reset to the sample). */
  sample: boolean;
}

/**
 * The plan of this browser: loaded from IndexedDB on start (a new visitor gets the sample household,
 * marked as such), changed only through the methods below, validated by the engine schema on every
 * change and saved back after each one.
 */
export const PlanStore = signalStore(
  { providedIn: "root" },
  withState<PlanState>({
    household: null,
    status: "loading",
    error: null,
    saving: false,
    sample: false,
  }),
  withComputed((store, clock = inject(Clock)) => {
    const today = clock.today();
    return {
      today: computed(() => today),
      netWorth: computed(() => {
        const h = store.household();
        return h ? netWorthOn(h, today) : null;
      }),
      projection: computed(() => {
        const h = store.household();
        if (!h) return null;
        const plugin = taxPluginFor(h);
        return project(
          h,
          plugin
            ? {
                tax: (income) => plugin.incomeTax(income, h),
                capitalGainsRate: plugin.capitalGainsRate,
              }
            : {},
        );
      }),
      currency: computed(() => store.household()?.baseCurrency ?? "PLN"),
    };
  }),
  withMethods((store, db = inject(PlanDb), clock = inject(Clock), i18n = inject(I18n)) => {
    const set = (recipe: (h: Household) => Household) => {
      const current = store.household();
      if (!current) return;
      patchState(store, { household: parseHousehold(recipe(current)), saving: true });
    };
    return {
      async load(): Promise<void> {
        try {
          const stored = await db.get(PLAN_ID);
          const household = stored
            ? migrateHousehold(stored.data)
            : sampleHousehold(clock.today(), PLAN_ID, i18n.locale());
          patchState(store, {
            household,
            status: "ready",
            error: null,
            sample: stored ? stored.sample === true : true,
          });
        } catch (error) {
          patchState(store, {
            status: "error",
            error: error instanceof Error ? error.message : String(error),
          });
        }
      },
      async save(): Promise<void> {
        const household = store.household();
        if (!household) return;
        await db.put({
          id: PLAN_ID,
          data: household,
          sample: store.sample(),
          updatedAt: Date.now(),
        });
        patchState(store, { saving: false });
      },
      update: set,
      /** Keeps the sample household as the person's own plan (the banner goes away). */
      keepSample(): void {
        patchState(store, { sample: false, saving: true });
      },
      upsertAccount(account: Account): void {
        set((h) => ({ ...h, accounts: upsert(h.accounts, account) }));
      },
      removeAccount(id: string): void {
        set((h) => ({
          ...h,
          accounts: h.accounts.filter((a) => a.id !== id),
          flows: h.flows.map((f) => (f.toAccountId === id ? { ...f, toAccountId: undefined } : f)),
          liabilities: h.liabilities.map((l) =>
            l.securedBy === id ? { ...l, securedBy: undefined } : l,
          ),
        }));
      },
      upsertLiability(liability: Liability): void {
        set((h) => ({ ...h, liabilities: upsert(h.liabilities, liability) }));
      },
      removeLiability(id: string): void {
        set((h) => ({ ...h, liabilities: h.liabilities.filter((l) => l.id !== id) }));
      },
      upsertFlow(flow: Flow): void {
        set((h) => ({ ...h, flows: upsert(h.flows, flow) }));
      },
      removeFlow(id: string): void {
        set((h) => ({ ...h, flows: h.flows.filter((f) => f.id !== id) }));
      },
      upsertEvent(event: OneOffEvent): void {
        set((h) => ({ ...h, events: upsert(h.events, event) }));
      },
      removeEvent(id: string): void {
        set((h) => ({ ...h, events: h.events.filter((e) => e.id !== id) }));
      },
      /** Records today's net worth in the history (one snapshot per day, the latest wins). */
      takeSnapshot(): void {
        const h = store.household();
        if (!h) return;
        const nw = netWorthOn(h, clock.today());
        const snapshot: Snapshot = {
          date: nw.date,
          currency: nw.currency,
          assets: nw.assets.toFixed(),
          liabilities: nw.liabilities.toFixed(),
          netWorth: nw.netWorth.toFixed(),
        };
        set((x) => ({
          ...x,
          snapshots: [...x.snapshots.filter((s) => s.date !== snapshot.date), snapshot].sort(
            (a, b) => a.date.localeCompare(b.date),
          ),
        }));
      },
      /** Starts over with an empty plan or the sample household. */
      reset(kind: "empty" | "sample"): void {
        const today = clock.today();
        const household =
          kind === "sample"
            ? sampleHousehold(today, PLAN_ID, i18n.locale())
            : emptyHousehold(PLAN_ID, today, "PLN", i18n.t().plan.defaultName);
        patchState(store, { household, saving: true, sample: kind === "sample" });
      },
      async deleteAll(): Promise<void> {
        await db.clear();
        patchState(store, {
          household: emptyHousehold(PLAN_ID, clock.today(), "PLN", i18n.t().plan.defaultName),
          saving: false,
          sample: false,
        });
      },
    };
  }),
  withHooks({
    onInit(store) {
      void store.load();
      // Save after every change; the write is small (one JSON row) and IndexedDB is asynchronous.
      effect(() => {
        if (store.saving()) untracked(() => void store.save());
      });
    },
  }),
);

function upsert<T extends { id: string }>(list: readonly T[], item: T): T[] {
  const at = list.findIndex((x) => x.id === item.id);
  return at < 0 ? [...list, item] : list.map((x, i) => (i === at ? item : x));
}
