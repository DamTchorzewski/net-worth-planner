import { Decimal, dec, pct, ZERO } from "../../money/decimal";
import type { PlRules } from "./rules";

/** How a person's business income is taxed. */
export type BusinessForm = "scale" | "linear" | "lump";
/** Which social contributions the business pays: the full base, the preferential one, or none. */
export type BusinessZus = "full" | "preferential" | "none";

export interface PlEmployment {
  gross: Decimal;
  /** Enrolled in PPK: 2 % from the employee, 1.5 % from the employer (taxable for the employee). */
  ppk: boolean;
}

export interface PlBusiness {
  revenue: Decimal;
  form: BusinessForm;
  /** The lump-sum rate in percent (12 for IT services, 15 for many others, 8.5 for some). */
  lumpRate: Decimal;
  zus: BusinessZus;
  /** Business costs as a share of revenue, percent (scale and flat tax only). */
  costShare: Decimal;
  /** Months of the year the business runs (social and health contributions are monthly). */
  months: number;
}

/** One person's gross incomes of one tax year, in PLN. */
export interface PlPersonIncome {
  employment: readonly PlEmployment[];
  business: readonly PlBusiness[];
  /** Private rental income, taxed by the lump sum without costs. */
  rental: Decimal;
  /** Pensions (emerytura, renta) paid by ZUS: scale tax and 9 % health, no costs. */
  pension: Decimal;
  /** IKZE contributions paid this year (deducted from income up to the limit). */
  ikze: Decimal;
}

/** The parts of one person's tax year; amounts in PLN, contributions to the grosz, taxes to the złoty. */
export interface PlTaxResult {
  gross: Decimal;
  social: Decimal;
  health: Decimal;
  /** Scale tax after the reducing amount. */
  scaleTax: Decimal;
  linearTax: Decimal;
  lumpTax: Decimal;
  rentalTax: Decimal;
  solidarity: Decimal;
  /** Everything owed to the state: social + health + every tax. */
  total: Decimal;
  ppkEmployee: Decimal;
  ppkEmployer: Decimal;
  ikzeDeducted: Decimal;
  /** Gross − total − the employee's PPK contribution: what reaches the account. */
  net: Decimal;
  /** The base the scale tax was computed on, after rounding. */
  scaleBase: Decimal;
}

const grosz = (d: Decimal) => d.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
/** Tax bases and taxes are rounded to full złoty (Ordynacja podatkowa, art. 63 § 1). */
const zloty = (d: Decimal) => d.toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
const pos = (d: Decimal) => Decimal.max(d, ZERO);

/** The PIT scale on a rounded base: 12 % up to the threshold, 32 % above, less the reducing amount. */
export function scaleTax(base: Decimal, rules: PlRules): Decimal {
  const s = rules.scale;
  const b = zloty(pos(base));
  const threshold = dec(s.threshold);
  const tax = b.lte(threshold)
    ? b.mul(pct(s.lowRate)).sub(dec(s.reducingAmount))
    : threshold
        .mul(pct(s.lowRate))
        .sub(dec(s.reducingAmount))
        .add(b.sub(threshold).mul(pct(s.highRate)));
  return zloty(pos(tax));
}

/** Monthly social contributions of a business owner, each part rounded to the grosz as ZUS does. */
export function businessSocialMonthly(zus: BusinessZus, rules: PlRules): Decimal {
  if (zus === "none") return ZERO;
  const s = rules.social;
  const base = dec(zus === "full" ? s.selfEmployedBase : s.preferentialBase);
  const parts = [
    s.selfEmployedPension,
    s.selfEmployedDisability,
    s.selfEmployedSickness,
    s.selfEmployedAccident,
  ];
  if (zus === "full") parts.push(s.labourFund);
  return parts.reduce((sum, rate) => sum.add(grosz(base.mul(pct(rate)))), ZERO);
}

/**
 * One person's yearly tax and contributions under the Polish rules of `rules.year`, settled for the
 * whole year (the annual PIT return), not month by month as advance payments are.
 */
export function plPersonTax(income: PlPersonIncome, rules: PlRules): PlTaxResult {
  let gross = ZERO;
  let social = ZERO;
  let health = ZERO;
  let scaleIncome = ZERO;
  let linearIncome = ZERO;
  let linearTax = ZERO;
  let lumpTax = ZERO;
  let ppkEmployee = ZERO;
  let ppkEmployer = ZERO;
  let costsLeft = dec(rules.employeeCosts).mul(1.5); // several employers: up to 4500 zł a year

  // Employment (umowa o pracę).
  const s = rules.social;
  for (const job of income.employment) {
    if (job.gross.lte(0)) continue;
    gross = gross.add(job.gross);
    const capped = Decimal.min(job.gross, dec(s.annualCap));
    const jobSocial = grosz(capped.mul(pct(s.employeePension)))
      .add(grosz(capped.mul(pct(s.employeeDisability))))
      .add(grosz(job.gross.mul(pct(s.employeeSickness))));
    social = social.add(jobSocial);
    health = health.add(grosz(job.gross.sub(jobSocial).mul(pct(rules.health.rate))));
    const costs = Decimal.min(dec(rules.employeeCosts), costsLeft, job.gross.sub(jobSocial));
    costsLeft = costsLeft.sub(costs);
    let employer = ZERO;
    if (job.ppk) {
      employer = grosz(job.gross.mul(pct(rules.ppk.employer)));
      ppkEmployer = ppkEmployer.add(employer);
      ppkEmployee = ppkEmployee.add(grosz(job.gross.mul(pct(rules.ppk.employee))));
    }
    scaleIncome = scaleIncome.add(job.gross.sub(jobSocial).sub(costs).add(employer));
  }

  // Pensions.
  if (income.pension.gt(0)) {
    gross = gross.add(income.pension);
    health = health.add(grosz(income.pension.mul(pct(rules.health.rate))));
    scaleIncome = scaleIncome.add(income.pension);
  }

  // Business (jednoosobowa działalność): the first form of the year applies to all of it.
  const business = income.business.filter((b) => b.revenue.gt(0));
  if (business.length > 0) {
    const first = business[0]!;
    const revenue = business.reduce((sum, b) => sum.add(b.revenue), ZERO);
    const months = Math.min(12, Math.max(...business.map((b) => b.months)));
    gross = gross.add(revenue);
    const bizSocial = businessSocialMonthly(first.zus, rules).mul(months);
    social = social.add(bizSocial);
    const minimumHealth = dec(rules.health.minimumMonthly).mul(months);
    if (first.form === "lump") {
      const base = pos(revenue.sub(bizSocial));
      const monthly = base.lte(60000)
        ? rules.health.lump.upTo60k
        : base.lte(300000)
          ? rules.health.lump.upTo300k
          : rules.health.lump.above;
      const bizHealth = dec(monthly).mul(months);
      health = health.add(bizHealth);
      const taxable = pos(base.sub(bizHealth.mul(pct(rules.health.lumpDeductibleShare))));
      lumpTax = zloty(zloty(taxable).mul(pct(first.lumpRate)));
    } else {
      const costs = revenue.mul(pct(first.costShare));
      const bizIncome = pos(revenue.sub(costs).sub(bizSocial));
      if (first.form === "linear") {
        const bizHealth = Decimal.max(
          grosz(bizIncome.mul(pct(rules.health.linearRate))),
          minimumHealth,
        );
        health = health.add(bizHealth);
        const deductible = Decimal.min(bizHealth, dec(rules.health.linearDeductionCap));
        linearIncome = pos(bizIncome.sub(deductible));
      } else {
        health = health.add(
          Decimal.max(grosz(bizIncome.mul(pct(rules.health.rate))), minimumHealth),
        );
        scaleIncome = scaleIncome.add(bizIncome);
      }
    }
  }

  // IKZE: deducted from the scale income first, then from the flat-tax income, up to the limit.
  const ikzeLimit = dec(business.length > 0 ? rules.limits.ikzeSelfEmployed : rules.limits.ikze);
  let ikzeLeft = Decimal.min(income.ikze, ikzeLimit);
  const ikzeFromScale = Decimal.min(ikzeLeft, pos(scaleIncome));
  ikzeLeft = ikzeLeft.sub(ikzeFromScale);
  const ikzeFromLinear = Decimal.min(ikzeLeft, linearIncome);
  const ikzeDeducted = ikzeFromScale.add(ikzeFromLinear);

  const scaleBase = zloty(pos(scaleIncome.sub(ikzeFromScale)));
  const scale = scaleIncome.gt(0) ? scaleTax(scaleBase, rules) : ZERO;
  if (linearIncome.gt(0)) {
    linearTax = zloty(zloty(linearIncome.sub(ikzeFromLinear)).mul(pct(rules.linearRate)));
  }

  // Private rental: 8.5 % up to the threshold, 12.5 % above it.
  let rentalTax = ZERO;
  if (income.rental.gt(0)) {
    gross = gross.add(income.rental);
    const r = rules.rental;
    const low = Decimal.min(income.rental, dec(r.threshold));
    const high = pos(income.rental.sub(dec(r.threshold)));
    rentalTax = zloty(low.mul(pct(r.lowRate)).add(high.mul(pct(r.highRate))));
  }

  // Solidarity levy on scale and flat-tax income above 1 000 000 zł.
  const solidarityBase = pos(
    scaleIncome.add(linearIncome).sub(dec(rules.scale.solidarityThreshold)),
  );
  const solidarity = zloty(solidarityBase.mul(pct(rules.scale.solidarityRate)));

  const total = social
    .add(health)
    .add(scale)
    .add(linearTax)
    .add(lumpTax)
    .add(rentalTax)
    .add(solidarity);
  return {
    gross,
    social,
    health,
    scaleTax: scale,
    linearTax,
    lumpTax,
    rentalTax,
    solidarity,
    total,
    ppkEmployee,
    ppkEmployer,
    ikzeDeducted,
    net: gross.sub(total).sub(ppkEmployee),
    scaleBase,
  };
}
