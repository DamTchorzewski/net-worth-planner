import { isPlatformBrowser } from "@angular/common";
import { computed, effect, inject, PLATFORM_ID, untracked } from "@angular/core";
import {
  type Account,
  type Household,
  type Liability,
  migrateHousehold,
  netWorthOn,
  parseHousehold,
  projectWithTaxes,
  sampleHousehold,
  emptyHousehold,
  type Flow,
  type OneOffEvent,
  type Snapshot,
  applyScenario,
  comparePaths,
  forkScenario,
  MAX_SCENARIOS,
  type PathComparison,
  type Projection,
  type Scenario,
  scenarioRemove,
  scenarioRevert,
  scenarioUpsert,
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
export const BASELINE = "baseline";

type ScenarioCollection = "accounts" | "liabilities" | "flows" | "events";

/** The baseline or one forked path, projected, with its place in the fixed colour order. */
export interface PlanPath {
  id: string;
  name: string;
  note: string;
  /** 0 = baseline, 1–3 = paths A–C: colour, line style and marker. */
  slot: number;
  household: Household;
  projection: Projection;
  /** Against the baseline; null for the baseline itself. */
  comparison: PathComparison | null;
  scenario: Scenario | null;
}

/**
 * Remembers whether this browser holds its own plan or the sample (`wl-plan` in localStorage), so the
 * next visit hides the prerendered sample banner before the first paint (src/index.html).
 */
function rememberPlanKind(sample: boolean | null): void {
  try {
    if (sample === null) globalThis.localStorage?.removeItem("wl-plan");
    else globalThis.localStorage?.setItem("wl-plan", sample ? "sample" : "own");
  } catch {
    // Storage may be blocked; the banner then shows until the plan is read.
  }
}

export function runProjection(h: Household): Projection {
  return projectWithTaxes(h);
}

/**
 * Projections keyed by the household they ran on, so editing one path recomputes only that path
 * (a projection takes about 20 ms; four at once stay under the 100 ms budget of an interaction).
 */
const projectionCache = new Map<string, Projection>();
function cachedProjection(h: Household): Projection {
  const key = JSON.stringify(h);
  const hit = projectionCache.get(key);
  if (hit) return hit;
  const result = runProjection(h);
  projectionCache.set(key, result);
  if (projectionCache.size > 12) projectionCache.delete(projectionCache.keys().next().value!);
  return result;
}

/** Lets the browser paint and answer input between two long pieces of work. */
const yieldToMain = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/**
 * Runs the baseline and every path once, each in its own task, before the plan is shown: the first
 * render then reads them from the cache instead of computing four projections in one long task.
 */
/** The pages that show every path: the overview, Scenarios and the stress test, in both languages. */
const PATH_PAGES = /^\/(en\/?)?(scenarios\/?|simulation\/?)?$/;

/**
 * Projects the baseline, and the paths when `paths` is set, one per task (yielding first), so no
 * single task holds the page for long. Results land in the shared cache.
 */
async function warmProjections(h: Household, paths: boolean): Promise<void> {
  const variants = [
    { ...h, scenarios: [] },
    ...(paths ? h.scenarios.map((s) => applyScenario(h, s)) : []),
  ];
  for (const variant of variants) {
    await yieldToMain();
    cachedProjection(variant);
  }
}

interface PlanState {
  household: Household | null;
  status: "loading" | "ready" | "error";
  error: string | null;
  /** True until the first save after a change has finished. */
  saving: boolean;
  /** The plan is the sample household (a first visit or a reset to the sample). */
  sample: boolean;
  /** The path the overview and the switcher highlight. */
  selectedPath: string;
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
    selectedPath: BASELINE,
  }),
  withComputed((store, clock = inject(Clock)) => {
    const today = clock.today();
    return {
      today: computed(() => today),
      netWorth: computed(() => {
        const h = store.household();
        return h ? netWorthOn(h, today) : null;
      }),
      /** The baseline: the plan itself, without its paths. */
      projection: computed(() => {
        const h = store.household();
        return h ? cachedProjection({ ...h, scenarios: [] }) : null;
      }),
      currency: computed(() => store.household()?.baseCurrency ?? "PLN"),
    };
  }),
  withComputed((store) => {
    /** One path: the baseline (index -1) or a scenario applied to it, projected through the cache. */
    const pathAt = (h: Household, baseline: Projection, index: number): PlanPath => {
      if (index < 0) {
        return {
          id: BASELINE,
          name: "",
          note: "",
          slot: 0,
          household: { ...h, scenarios: [] },
          projection: baseline,
          comparison: null,
          scenario: null,
        };
      }
      const s = h.scenarios[index]!;
      const applied = applyScenario(h, s);
      const projection = cachedProjection(applied);
      return {
        id: s.id,
        name: s.name,
        note: s.note,
        slot: index + 1,
        household: applied,
        projection,
        comparison: comparePaths(baseline, projection),
        scenario: s,
      };
    };
    const paths = computed<PlanPath[]>(() => {
      const h = store.household();
      const baseline = store.projection();
      if (!h || !baseline) return [];
      return [-1, ...h.scenarios.map((_, i) => i)].map((i) => pathAt(h, baseline, i));
    });
    return {
      paths,
      canFork: computed(() => (store.household()?.scenarios.length ?? 0) < MAX_SCENARIOS),
      /**
       * The highlighted path, computed on its own: pages that show one path never pay for the
       * projections of the others.
       */
      selected: computed<PlanPath | null>(() => {
        const h = store.household();
        const baseline = store.projection();
        if (!h || !baseline) return null;
        const index = h.scenarios.findIndex((s) => s.id === store.selectedPath());
        return pathAt(h, baseline, index);
      }),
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
          // A page that shows one path projects only the baseline now; the paths follow a few
          // seconds later, once the page is quiet, so opening the overview next is instant.
          const pathPage = PATH_PAGES.test(globalThis.location?.pathname ?? "/");
          await warmProjections(household, pathPage);
          if (!pathPage) setTimeout(() => void warmProjections(household, true), 6000);
          const sample = stored ? stored.sample === true : true;
          patchState(store, { household, status: "ready", error: null, sample });
          rememberPlanKind(sample);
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
        rememberPlanKind(store.sample());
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
      selectPath(id: string): void {
        patchState(store, { selectedPath: id });
      },
      /** Forks a new path from the baseline; returns its id, or null at the limit. */
      forkPath(name: string): string | null {
        const h = store.household();
        if (!h || h.scenarios.length >= MAX_SCENARIOS) return null;
        const id = `path-${crypto.randomUUID().slice(0, 8)}`;
        set((x) => ({ ...x, scenarios: [...x.scenarios, forkScenario(id, name)] }));
        return id;
      },
      updatePath(
        id: string,
        change: Partial<Pick<Scenario, "name" | "note" | "assumptions">>,
      ): void {
        set((h) => ({
          ...h,
          scenarios: h.scenarios.map((s) => (s.id === id ? { ...s, ...change } : s)),
        }));
      },
      removePath(id: string): void {
        set((h) => ({ ...h, scenarios: h.scenarios.filter((s) => s.id !== id) }));
        if (store.selectedPath() === id) patchState(store, { selectedPath: BASELINE });
      },
      pathUpsert<C extends ScenarioCollection>(
        id: string,
        collection: C,
        item: Scenario["upserts"][C][number],
      ): void {
        set((h) => ({
          ...h,
          scenarios: h.scenarios.map((s) =>
            s.id === id ? scenarioUpsert(s, collection, item) : s,
          ),
        }));
      },
      pathRemove(id: string, collection: ScenarioCollection, itemId: string): void {
        set((h) => {
          const inBaseline = (h[collection] as { id: string }[]).some((x) => x.id === itemId);
          return {
            ...h,
            scenarios: h.scenarios.map((s) =>
              s.id === id ? scenarioRemove(s, collection, itemId, inBaseline) : s,
            ),
          };
        });
      },
      pathRevert(id: string, collection: ScenarioCollection, itemId: string): void {
        set((h) => ({
          ...h,
          scenarios: h.scenarios.map((s) =>
            s.id === id ? scenarioRevert(s, collection, itemId) : s,
          ),
        }));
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
      /** Replaces the plan with an imported or shared one (validated by the engine first). */
      replace(household: Household): void {
        patchState(store, {
          household: parseHousehold({ ...household, id: PLAN_ID }),
          saving: true,
          sample: false,
          selectedPath: BASELINE,
        });
      },
      /** Adds flows (from a bank statement) to the baseline. */
      addFlows(flows: readonly Flow[]): void {
        set((h) => ({ ...h, flows: [...h.flows, ...flows] }));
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
        rememberPlanKind(null);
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
      // A prerendered page shows "opening your plan"; the plan lives in this browser's IndexedDB.
      if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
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
