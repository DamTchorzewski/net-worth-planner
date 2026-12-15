/// <reference lib="webworker" />
import type { SimInput } from "@engine/montecarlo/inputs";
import { type SimOptions, simulate } from "@engine/montecarlo/simulate";

/** One slice of a Monte Carlo run: simulate the paths, send the buffers back without copying. */
addEventListener(
  "message",
  (event: MessageEvent<{ id: number; input: SimInput; options: SimOptions }>) => {
    const { id, input, options } = event.data;
    try {
      const chunk = simulate(input, options);
      (self as unknown as Worker).postMessage({ id, chunk }, [
        chunk.netWorth.buffer,
        chunk.ruin.buffer,
      ]);
    } catch (error) {
      (self as unknown as Worker).postMessage({
        id,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  },
);
