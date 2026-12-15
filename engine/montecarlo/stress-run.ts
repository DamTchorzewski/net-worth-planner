import type { Household } from "../model/household";
import { projectWithTaxes } from "../projection/with-taxes";
import { taxPluginFor } from "../tax/plugin";
import { simInput } from "./inputs";
import { type ReturnModel, simulate, summarize } from "./simulate";
import { stressCases, type StressTest, type Verdict, verdict } from "./stress";

export interface StressResult {
  id: StressTest;
  success: number;
  verdict: Verdict;
  endMedian: number;
}

/**
 * Every stress test of a household, start to end: each case's projection, its inputs and its paths.
 * Runs in a worker, so the projections (tens of milliseconds each on a phone) never block the page.
 */
export function runStressTests(
  household: Household,
  settings: { paths: number; seed: number; model: ReturnModel },
): StressResult[] {
  const rate = Number(taxPluginFor(household)?.capitalGainsRate ?? "0") / 100;
  const base = projectWithTaxes(household);
  return stressCases(household).map((c) => {
    const projection = c.household === household ? base : projectWithTaxes(c.household);
    const input = simInput(c.household, projection, rate, { shocks: c.shocks });
    const s = summarize(input, [
      simulate(input, { seed: settings.seed, model: settings.model, from: 0, to: settings.paths }),
    ]);
    return { id: c.id, success: s.success, verdict: verdict(s.success), endMedian: s.endMedian };
  });
}
