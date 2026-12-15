import { Injectable } from "@angular/core";
import {
  type Household,
  type ReturnModel,
  runStressTests,
  type StressResult,
  type SimChunk,
  type SimInput,
  type SimSummary,
  simulate,
  slices,
  summarize,
} from "@engine/index";

export interface RunSettings {
  paths: number;
  seed: number;
  model: ReturnModel;
}

interface Pending {
  resolve: (chunk: SimChunk) => void;
  reject: (error: Error) => void;
}

/**
 * A pool of Web Workers that share the paths of a Monte Carlo run. Each path has its own random
 * stream, so the result is the same with one worker or eight. Without workers (tests, old
 * browsers) the run happens on the main thread.
 */
@Injectable({ providedIn: "root" })
export class MonteCarlo {
  private workers: Worker[] = [];
  private readonly pending = new Map<number, Pending>();
  private nextId = 1;

  /** How many workers a run uses: the cores minus one for the page, at most four. */
  readonly size = Math.max(1, Math.min(4, (globalThis.navigator?.hardwareConcurrency ?? 2) - 1));

  private stressWorker: Worker | null = null;
  private readonly stressPending = new Map<
    number,
    { resolve: (r: StressResult[]) => void; reject: (e: Error) => void }
  >();

  /** The stress tests of a household, run in their own worker (projections included). */
  stress(household: Household, settings: RunSettings): Promise<StressResult[]> {
    if (typeof Worker === "undefined") return Promise.resolve(runStressTests(household, settings));
    if (!this.stressWorker) {
      const worker = new Worker(new URL("./stress.worker", import.meta.url), { type: "module" });
      worker.addEventListener(
        "message",
        (e: MessageEvent<{ id: number; stress?: StressResult[]; error?: string }>) => {
          const job = this.stressPending.get(e.data.id);
          if (!job) return;
          this.stressPending.delete(e.data.id);
          if (e.data.stress) job.resolve(e.data.stress);
          else job.reject(new Error(e.data.error ?? "Stress test failed"));
        },
      );
      worker.addEventListener("error", (e) => {
        for (const [id, job] of this.stressPending) {
          job.reject(new Error(e.message || "Stress test worker failed"));
          this.stressPending.delete(id);
        }
      });
      this.stressWorker = worker;
    }
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.stressPending.set(id, { resolve, reject });
      this.stressWorker!.postMessage({ id, household, settings });
    });
  }

  async run(input: SimInput, settings: RunSettings): Promise<SimSummary> {
    const parts = slices(settings.paths, this.size);
    if (typeof Worker === "undefined") {
      return summarize(
        input,
        parts.map((p) => simulate(input, { seed: settings.seed, model: settings.model, ...p })),
      );
    }
    this.ensureWorkers();
    const chunks = await Promise.all(
      parts.map((p, i) =>
        this.send(this.workers[i % this.workers.length]!, input, {
          seed: settings.seed,
          model: settings.model,
          ...p,
        }),
      ),
    );
    return summarize(input, chunks);
  }

  private ensureWorkers(): void {
    if (this.workers.length > 0) return;
    for (let i = 0; i < this.size; i++) {
      const worker = new Worker(new URL("./monte-carlo.worker", import.meta.url), {
        type: "module",
      });
      worker.addEventListener(
        "message",
        (e: MessageEvent<{ id: number; chunk?: SimChunk; error?: string }>) => {
          const job = this.pending.get(e.data.id);
          if (!job) return;
          this.pending.delete(e.data.id);
          if (e.data.chunk) job.resolve(e.data.chunk);
          else job.reject(new Error(e.data.error ?? "Simulation failed"));
        },
      );
      worker.addEventListener("error", (e) => {
        for (const [id, job] of this.pending) {
          job.reject(new Error(e.message || "Simulation worker failed"));
          this.pending.delete(id);
        }
      });
      this.workers.push(worker);
    }
  }

  private send(
    worker: Worker,
    input: SimInput,
    options: { seed: number; model: ReturnModel; from: number; to: number },
  ): Promise<SimChunk> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      worker.postMessage({ id, input, options });
    });
  }
}
