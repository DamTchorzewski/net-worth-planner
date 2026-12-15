import type { Household } from "../model/household";
import { taxPluginFor } from "../tax/plugin";
import { type Projection, project, type TaxOutcome, type YearIncome } from "./project";

/**
 * A year's tax by everything it depends on (the year's incomes and contributions, the people, their
 * accounts and the tax profile): scenario paths share most years, so each is computed once. Outcomes are immutable.
 */
const taxCache = new Map<string, TaxOutcome>();

function taxKey(income: YearIncome, h: Household): string {
  return JSON.stringify([
    income.year,
    income.byCategory,
    income.flows.map((f) => [f.flow, f.amount, f.months]),
    income.contributions.map((c) => [c.flow.id, c.account.id, c.account.wrapper, c.amount]),
    h.people,
    // PPK and IKZE: the plugin finds the accounts contributions go to.
    h.accounts.map((a) => [a.id, a.kind, a.wrapper, a.ownerId]),
    h.taxProfile,
    h.assumptions.taxRate,
    h.baseCurrency,
  ]);
}

/** The projection with the household's tax profile applied (incomes taxed, Belka on interest). */
export function projectWithTaxes(h: Household): Projection {
  const plugin = taxPluginFor(h);
  if (!plugin) return project(h, {});
  return project(h, {
    tax: (income) => {
      const key = taxKey(income, h);
      let hit = taxCache.get(key);
      if (!hit) {
        hit = plugin.incomeTax(income, h);
        if (taxCache.size >= 2000) taxCache.delete(taxCache.keys().next().value!);
        taxCache.set(key, hit);
      }
      return hit;
    },
    capitalGainsRate: plugin.capitalGainsRate,
  });
}
