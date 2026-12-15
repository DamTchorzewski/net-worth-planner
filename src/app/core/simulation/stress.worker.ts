/// <reference lib="webworker" />
import type { Household } from "@engine/model/household";
import type { ReturnModel } from "@engine/montecarlo/simulate";
import { runStressTests } from "@engine/montecarlo/stress-run";

/** The stress tests of one household, off the page's thread (they need four decimal projections). */
addEventListener(
  "message",
  (
    event: MessageEvent<{
      id: number;
      household: Household;
      settings: { paths: number; seed: number; model: ReturnModel };
    }>,
  ) => {
    const { id, household, settings } = event.data;
    try {
      postMessage({ id, stress: runStressTests(household, settings) });
    } catch (error) {
      postMessage({ id, error: error instanceof Error ? error.message : String(error) });
    }
  },
);
