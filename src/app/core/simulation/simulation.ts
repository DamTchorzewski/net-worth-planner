import { computed, effect, inject, Injectable, signal, untracked } from "@angular/core";
import {
  type Household,
  type Projection,
  type ReturnModel,
  safeWithdrawalRate,
  type SimSummary,
  simInput,
  type StressResult,
  taxPluginFor,
  type WithdrawalResult,
} from "@engine/index";
import { type PlanPath, PlanStore } from "../state/plan.store";
import { MonteCarlo, type RunSettings } from "./monte-carlo";

export type { StressResult };

export interface SimulationResult {
  pathId: string;
  settings: RunSettings;
  summary: SimSummary;
  stress: StressResult[];
  /** The safe withdrawal rate of the plan's investments in the same random markets; null without any. */
  withdrawal: WithdrawalResult | null;
  /** The deterministic projection of the same path, for the dashed line on the fan chart. */
  projection: Projection;
  ms: number;
}

/** The quick run behind the overview: small enough to finish in well under a second. */
export const QUICK: RunSettings = { paths: 2000, seed: 2026, model: "normal" };
const STRESS_PATHS = 1000;
/** The size of the run behind each path's own range on the overview. */
const BAND_PATHS = 1000;

/** One path's P10–P90 range from its own quick run, kept while the path's projection is the same. */
export interface PathBand {
  projection: Projection;
  p10: readonly number[];
  p90: readonly number[];
}
/** Run sizes offered on the stress test page and used by the overview's run button. */
export const PATH_COUNTS = [1000, 5000, 10000] as const;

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

  /** The person's run settings, shared by the stress test page and the overview's run button. */
  readonly paths = signal<number>(10000);
  readonly model = signal<ReturnModel>("normal");
  readonly seed = signal(2026);
  /** How many workers share a run. */
  readonly workers = this.pool.size;

  /** The full run, while it still describes the highlighted path as it is now. */
  readonly finished = computed(() => {
    const f = this.full();
    const sel = this.store.selected();
    return f && sel && f.pathId === sel.id && f.projection === sel.projection ? f : null;
  });

  /** The full run when there is one for the highlighted path, otherwise the quick run. */
  readonly latest = computed(() => this.finished() ?? this.current());

  /** The quick result, only while it still describes the highlighted path as it is now. */
  readonly current = computed(() => {
    const q = this.quick();
    const sel = this.store.selected();
    return q && sel && q.pathId === sel.id && q.projection === sel.projection ? q : null;
  });

  /** Every path's own P10–P90 range (a small run each), so the overview can draw a band per path. */
  readonly bands = signal<ReadonlyMap<string, PathBand>>(new Map());

  private timer: ReturnType<typeof setTimeout> | undefined;
  private bandTimer: ReturnType<typeof setTimeout> | undefined;
  private generation = 0;
  private bandGeneration = 0;

  constructor() {
    effect(() => {
      const sel = this.store.selected();
      if (!sel) return;
      clearTimeout(this.timer);
      // Wait for the plan to settle (typing, several edits) before using the cores.
      this.timer = setTimeout(() => untracked(() => void this.runQuick(sel)), 400);
    });
    effect(() => {
      const paths = this.store.paths();
      clearTimeout(this.bandTimer);
      // After the highlighted path's own run, so the overview's ring comes first.
      this.bandTimer = setTimeout(() => untracked(() => void this.runBands(paths)), 900);
    });
  }

  /** A small run per path whose projection changed; the others keep their range. */
  private async runBands(paths: readonly PlanPath[]): Promise<void> {
    const gen = ++this.bandGeneration;
    const old = this.bands();
    const next = new Map<string, PathBand>();
    try {
      for (const path of paths) {
        const known = old.get(path.id);
        if (known && known.projection === path.projection) {
          next.set(path.id, known);
          continue;
        }
        const h = path.household;
        const input = simInput(h, path.projection, capitalRate(h));
        const s = await this.pool.run(input, { ...QUICK, paths: BAND_PATHS });
        if (gen !== this.bandGeneration) return;
        next.set(path.id, { projection: path.projection, p10: s.bands.p10, p90: s.bands.p90 });
      }
      if (gen === this.bandGeneration) this.bands.set(next);
    } catch {
      // The ranges are a picture only: the ring and the stress tests report their own errors.
    }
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

  /** A full run of the highlighted path with the shared settings. */
  runSelected(): Promise<SimulationResult | null> {
    const path = this.store.selected();
    if (!path) return Promise.resolve(null);
    return this.run(path, { paths: this.paths(), model: this.model(), seed: this.seed() });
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
    const input = simInput(h, path.projection, rate);
    // The stress tests run in their own worker while the paths of the main run use the pool.
    const [summary, stress] = await Promise.all([
      this.pool.run(input, settings),
      this.pool.stress(h, { ...settings, paths: stressPaths }),
    ]);
    const withdrawal = safeWithdrawalRate(input, {
      seed: settings.seed,
      model: settings.model,
      paths: stressPaths,
      inflation: Number(h.assumptions.inflation) / 100,
    });
    return {
      pathId: path.id,
      settings,
      summary,
      stress,
      withdrawal,
      projection: path.projection,
      ms: performance.now() - started,
    };
  }
}

export type { ReturnModel };
