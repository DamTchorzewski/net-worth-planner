import { Decimal, dec, pct, ZERO } from "../money/decimal";
import type { Account, Household } from "../model/household";
import type { TaxOutcome, YearIncome } from "../projection/project";
import {
  type PlBusiness,
  type PlEmployment,
  type PlPersonIncome,
  plPersonTax,
  type PlTaxResult,
} from "./pl/calculate";
import { type PlRules, plRulesFor, type Source } from "./pl/rules";

/**
 * A tax profile turns a year's gross incomes into what is owed. Profiles are plain objects so another
 * country can be added without touching the projection (docs/taxes.md, "Adding a country").
 */
export interface TaxPlugin {
  id: string;
  /** The years with their own rules; other years borrow the nearest. */
  years: readonly number[];
  sources: readonly Source[];
  /** Tax on interest of taxable deposits and bonds, percent (taken yearly by the projection). */
  capitalGainsRate: string;
  incomeTax(income: YearIncome, household: Household): TaxOutcome;
}

/** One person's Polish tax year, with the rules used (for the Taxes page). */
export interface PlPersonYear {
  personId: string;
  rules: PlRules;
  exact: boolean;
  income: PlPersonIncome;
  result: PlTaxResult;
}

const SHARED = "";

/** Groups the gross income flows of a year by person and by Polish tax treatment. */
export function plIncomesByPerson(
  income: YearIncome,
  household: Household,
): Map<string, PlPersonIncome> {
  const people = new Map<string, PlPersonIncome>();
  const get = (id: string) => {
    let p = people.get(id);
    if (!p) {
      p = { employment: [], business: [], rental: ZERO, pension: ZERO, ikze: ZERO };
      people.set(id, p);
    }
    return p;
  };
  for (const { flow, amount, months } of income.flows) {
    const p = get(flow.ownerId ?? SHARED);
    switch (flow.category) {
      case "employment":
        // Without a PPK account in the plan the person is treated as not enrolled.
        (p.employment as PlEmployment[]).push({
          gross: amount,
          ppk: flow.ppk && !!ppkAccountFor(household, flow.ownerId ?? SHARED),
        });
        break;
      case "b2b":
        (p.business as PlBusiness[]).push({
          revenue: amount,
          form: flow.business?.form ?? "linear",
          lumpRate: dec(flow.business?.lumpRate ?? "12"),
          zus: flow.business?.zus ?? "full",
          costShare: dec(flow.business?.costShare ?? "0"),
          months,
        });
        break;
      case "rental":
        p.rental = p.rental.add(amount);
        break;
      case "pension":
        p.pension = p.pension.add(amount);
        break;
      default:
        // Benefits and other incomes are not taxed (500+, gifts); they count as they are.
        break;
    }
  }
  for (const c of income.contributions) {
    if (c.account.wrapper === "ikze") {
      const p = get(c.account.ownerId ?? c.flow.ownerId ?? SHARED);
      p.ikze = p.ikze.add(c.amount);
    }
  }
  return people;
}

/** Every person's Polish tax year (used by the plugin and shown on the Taxes page). */
export function plTaxYear(income: YearIncome, household: Household): PlPersonYear[] {
  const { rules, exact } = plRulesFor(income.year);
  return [...plIncomesByPerson(income, household)].map(([personId, personIncome]) => ({
    personId,
    rules,
    exact,
    income: personIncome,
    result: plPersonTax(personIncome, rules),
  }));
}

function ppkAccountFor(household: Household, personId: string): Account | undefined {
  const ppk = household.accounts.filter((a) => a.wrapper === "ppk");
  return ppk.find((a) => (a.ownerId ?? SHARED) === personId) ?? ppk[0];
}

export const polishTax: TaxPlugin = {
  id: "pl",
  years: [2026],
  sources: plRulesFor(2026).rules.sources,
  capitalGainsRate: plRulesFor(2026).rules.capitalGainsRate,
  incomeTax(income, household) {
    let total = ZERO;
    let withheld = ZERO;
    const deposits: { accountId: string; amount: Decimal }[] = [];
    for (const person of plTaxYear(income, household)) {
      total = total.add(person.result.total);
      const ppk = ppkAccountFor(household, person.personId);
      if (ppk && person.result.ppkEmployee.gt(0)) {
        withheld = withheld.add(person.result.ppkEmployee);
        deposits.push({
          accountId: ppk.id,
          amount: person.result.ppkEmployee.add(person.result.ppkEmployer),
        });
      }
    }
    return { total, withheld, deposits };
  },
};

/** A flat effective rate on every gross income: a simple profile for other countries. */
export function genericTax(rate: string): TaxPlugin {
  return {
    id: "generic",
    years: [],
    sources: [],
    capitalGainsRate: "0",
    incomeTax(income) {
      const gross = income.flows.reduce((sum, f) => sum.add(f.amount), ZERO);
      return { total: gross.mul(pct(rate)).toDecimalPlaces(2, Decimal.ROUND_HALF_UP) };
    },
  };
}

/** The plugin a plan uses, or null when its incomes are entered net. */
export function taxPluginFor(household: Household): TaxPlugin | null {
  switch (household.taxProfile) {
    case "pl":
      return polishTax;
    case "generic":
      return genericTax(household.assumptions.taxRate);
    default:
      return null;
  }
}
