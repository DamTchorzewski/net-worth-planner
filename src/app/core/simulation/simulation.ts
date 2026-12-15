import { computed, effect, inject, Injectable, signal, untracked } from "@angular/core";
import {
  type Household,
  type Projection,
  type ReturnModel,
  type SimSummary,
  simInput,
  stressCases,
  type StressTest,
  taxPluginFor,
  type Verdict,
  verdict,
} from "@engine/index";
import { type PlanPath, PlanStore, runProjection } from "../state/plan.store";
import { MonteCarlo, type RunSettings } from "./monte-carlo";

export interface StressResult {
  id: StressTest;
  success: number;
  verdict: Verdict;
  endMedian: number;
}

export interface SimulationResult {
  pathId: string;
  settings: RunSettings;
  summary: SimSummary;
  stress: StressResult[];
  /** The deterministic projection of the same path, for the dashed line on the fan chart. */
  projection: Projection;
  ms: number;
}

/** The quick run behind the overview: small enough to finish in well under a second. */
export const QUICK: RunSettings = { paths: 2000, seed: 2026, model: "normal" };
const STRESS_PATHS = 1000;

function capitalRate(h: Household): number {
  return Number(taxPluginFor(h)?.capitalGainsRate ?? "0") / 100;
}

/**
 * Monte Carlo results for the plan's paths: a quick run of the highlighted path for the overview
 * (re-run a moment after the plan changes) and full runs started on the stress test page.
 */
@Injectable({ providedIn: "root" })
export class Simulation {
  private readonly store = inject(PlanStore);
  private readonly pool = inject(MonteCarlo);

  readonly quick = signal<SimulationResult | null>(null);
  readonly full = signal<SimulationResult | null>(null);
  readonly running = signal(false);
  readonly error = signal<string | null>(null);

  /** The quick result, only while it still describes the highlighted path as it is now. */
  readonly current = computed(() => {
    const q = this.quick();
    const sel = this.store.selected();
    return q && sel && q.pathId === sel.id && q.projection === sel.projection ? q : null;
  });

  private timer: ReturnType<typeof setTimeout> | undefined;
  private generation = 0;

  constructor() {
    effect(() => {
      const sel = this.store.selected();
      if (!sel) return;
      clearTimeout(this.timer);
      // Wait for the plan to settle (typing, several edits) before using the cores.
      this.timer = setTimeout(() => untracked(() => void this.runQuick(sel)), 400);
    });
  }

  private async runQuick(path: PlanPath): Promise<void> {
    const gen = ++this.generation;
    try {
      const result = await this.compute(path, QUICK, STRESS_PATHS);
      if (gen === this.generation) this.quick.set(result);
    } catch (e) {
      if (gen === this.generation) this.error.set(e instanceof Error ? e.message : String(e));
    }
  }

  /** A full run of one path with the person's settings (stress tests included). */
  async run(path: PlanPath, settings: RunSettings): Promise<SimulationResult> {
    this.running.set(true);
    this.error.set(null);
    try {
      const result = await this.compute(path, settings, Math.min(settings.paths, 2000));
      this.full.set(result);
      return result;
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : String(e));
      throw e;
    } finally {
      this.running.set(false);
    }
  }

  private async compute(
    path: PlanPath,
    settings: RunSettings,
    stressPaths: number,
  ): Promise<SimulationResult> {
    const started = performance.now();
    const h = path.household;
    const rate = capitalRate(h);
    const summary = await this.pool.run(simInput(h, path.projection, rate), settings);
    const stress: StressResult[] = [];
    for (const c of stressCases(h)) {
      const projection = c.household === h ? path.projection : runProjection(c.household);
      const s = await this.pool.run(simInput(c.household, projection, rate, { shocks: c.shocks }), {
        ...settings,
        paths: stressPaths,
      });
      stress.push({
        id: c.id,
        success: s.success,
        verdict: verdict(s.success),
        endMedian: s.endMedian,
      });
    }
    return {
      pathId: path.id,
      settings,
      summary,
      stress,
      projection: path.projection,
      ms: performance.now() - started,
    };
  }
}

export type { ReturnModel };
