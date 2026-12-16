import type { CurrencyCode } from "../money/currency";
import { Decimal, dec, type DecimalInput, ONE, pct, ZERO } from "../money/decimal";
import { Money } from "../money/money";
import { addMonths, daysBetween, parseIsoDate } from "../time/dates";

/** Equal instalments (raty równe, an annuity) or decreasing instalments (raty malejące). */
export type InstalmentType = "equal" | "decreasing";

/**
 * How a month's interest is counted. `30/360`: a twelfth of the annual rate every month (most loan
 * calculators, many leasing contracts). `actual/365`: the rate times the days since the last payment
 * over 365, which most Polish banks use for mortgages (check the contract's "sposób naliczania odsetek").
 */
export type InterestMethod = "30/360" | "actual/365";

/** After an overpayment the bank either keeps the instalment and shortens the term, or keeps the term and lowers the instalment. */
export type OverpaymentMode = "shorter" | "lower";

export interface RateChange {
  /** The first instalment (1-based) charged at the new rate. */
  fromMonth: number;
  /** Annual rate in percent (7.5 = 7.5 %). */
  annualRate: DecimalInput;
}

export interface Overpayment {
  /** Paid together with instalment `month` (1-based), after it. */
  month: number;
  amount: DecimalInput;
  mode: OverpaymentMode;
}

export interface RecurringOverpayment {
  amount: DecimalInput;
  /** First month (1-based) with the overpayment. */
  fromMonth: number;
  /** Last month, inclusive; empty = until the loan is repaid. */
  toMonth?: number;
  /** Every `every` months (1 = monthly, 12 = yearly). */
  every?: number;
  mode: OverpaymentMode;
}

export interface LoanParams {
  principal: DecimalInput;
  currency: CurrencyCode;
  /** Annual nominal rate in percent at the start. */
  annualRate: DecimalInput;
  months: number;
  type: InstalmentType;
  /** The day the money was paid out (YYYY-MM-DD); the first instalment falls one month later. */
  startDate: string;
  interest?: InterestMethod;
  rateChanges?: readonly RateChange[];
  overpayments?: readonly Overpayment[];
  recurringOverpayment?: RecurringOverpayment;
}

export interface ScheduleRow {
  month: number;
  date: string;
  /** Annual rate in percent used for this instalment. */
  annualRate: string;
  /** Instalment: principal + interest (without the overpayment). */
  payment: Money;
  principal: Money;
  interest: Money;
  overpayment: Money;
  /** Balance after the instalment and the overpayment. */
  balance: Money;
}

export interface Schedule {
  rows: ScheduleRow[];
  totalInterest: Money;
  totalPaid: Money;
  totalOverpaid: Money;
  months: number;
  /** The first regular instalment, for a quick comparison. */
  firstPayment: Money;
  lastDate: string;
}

const MAX_MONTHS = 1200;

/**
 * The annuity instalment for `balance` over `months` at a monthly rate `r`:
 * A = B · r / (1 − (1 + r)^−n), and B / n when r = 0. Not rounded.
 */
export function annuity(balance: Decimal, r: Decimal, months: number): Decimal {
  if (months <= 0) return balance;
  if (r.isZero()) return balance.div(months);
  return balance.mul(r).div(ONE.sub(ONE.add(r).pow(-months)));
}

/** The number of months an instalment `a` needs to repay `balance` at monthly rate `r` (rounded up). */
function monthsToRepay(balance: Decimal, r: Decimal, a: Decimal): number {
  if (balance.lte(0)) return 0;
  if (r.isZero()) return balance.div(a).ceil().toNumber();
  const interestOnly = balance.mul(r);
  if (a.lte(interestOnly)) return MAX_MONTHS;
  // n = −ln(1 − B·r / A) / ln(1 + r)
  const n = ONE.sub(balance.mul(r).div(a)).ln().neg().div(ONE.add(r).ln());
  return Math.min(MAX_MONTHS, n.sub("1e-9").ceil().toNumber());
}

/**
 * The repayment schedule of a loan, to the grosz, the way a bank prints it:
 * - interest of each month is rounded half-up to the grosz;
 * - an equal instalment is the annuity rounded half-up, recomputed after a rate change and after an
 *   overpayment in "lower" mode; the last instalment takes the rounding difference;
 * - a decreasing instalment repays balance / remaining months (rounded) plus that month's interest.
 * Overpayments are applied after the instalment of their month and never exceed the balance.
 */
export function amortise(params: LoanParams): Schedule {
  validate(params);
  const cur = params.currency;
  const money = (d: Decimal) => Money.of(d, cur);
  const round = (d: Decimal) => d.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const method = params.interest ?? "30/360";
  const anchorDay = parseIsoDate(params.startDate).d;
  const changes = [...(params.rateChanges ?? [])].sort((a, b) => a.fromMonth - b.fromMonth);

  let balance = round(dec(params.principal));
  let annual = dec(params.annualRate);
  let r = pct(annual).div(12);
  /** Planned instalments left, including the current one. */
  let remaining = params.months;
  let instalment = round(annuity(balance, r, remaining));
  let principalStep = round(balance.div(remaining));
  let previousDate = params.startDate;

  const rows: ScheduleRow[] = [];
  let totalInterest = ZERO;
  let totalOverpaid = ZERO;

  for (let month = 1; balance.gt(0) && month <= MAX_MONTHS; month++) {
    const date = addMonths(params.startDate, month, anchorDay);
    const change = changes.filter((c) => c.fromMonth === month).at(-1);
    if (change) {
      annual = dec(change.annualRate);
      r = pct(annual).div(12);
      instalment = round(annuity(balance, r, remaining));
      principalStep = round(balance.div(remaining));
    }

    const periodRate =
      method === "30/360" ? r : pct(annual).mul(daysBetween(previousDate, date)).div(365);
    const interest = round(balance.mul(periodRate));

    let principal: Decimal;
    if (params.type === "equal") {
      principal = instalment.sub(interest);
      if (principal.lt(0)) principal = ZERO;
    } else {
      principal = principalStep;
    }
    if (remaining <= 1 || principal.gte(balance)) principal = balance;
    balance = balance.sub(principal);

    let over = Decimal.min(overpaymentFor(params, month), balance);
    if (over.lt(0)) over = ZERO;
    balance = balance.sub(over);
    const mode = modeFor(params, month);

    rows.push({
      month,
      date,
      annualRate: annual.toString(),
      payment: money(principal.add(interest)),
      principal: money(principal),
      interest: money(interest),
      overpayment: money(over),
      balance: money(balance),
    });
    totalInterest = totalInterest.add(interest);
    totalOverpaid = totalOverpaid.add(over);
    previousDate = date;
    remaining -= 1;

    if (over.gt(0) && balance.gt(0)) {
      if (mode === "lower") {
        instalment = round(annuity(balance, r, remaining));
        principalStep = round(balance.div(Math.max(remaining, 1)));
      } else if (params.type === "equal") {
        // Never past the planned term: a rounded-down instalment leaves a few grosz for the last one.
        remaining = Math.min(remaining, monthsToRepay(balance, r, instalment));
      } else {
        remaining = Math.min(remaining, balance.div(principalStep).ceil().toNumber());
      }
    }
  }

  const principalTotal = rows.reduce((acc, row) => acc.add(row.principal.amount), ZERO);
  return {
    rows,
    totalInterest: money(totalInterest),
    totalPaid: money(principalTotal.add(totalInterest).add(totalOverpaid)),
    totalOverpaid: money(totalOverpaid),
    months: rows.length,
    firstPayment: rows[0]?.payment ?? money(ZERO),
    lastDate: rows.at(-1)?.date ?? params.startDate,
  };
}

export interface OverpaymentComparison {
  base: Schedule;
  shorter: Schedule;
  lower: Schedule;
  /** Interest saved against no overpayment. */
  savedShorter: Money;
  savedLower: Money;
}

/** The same overpayment plan in both modes, against no overpayment at all. */
export function compareOverpaymentModes(
  params: LoanParams,
  plan: {
    overpayments?: readonly Omit<Overpayment, "mode">[];
    recurring?: Omit<RecurringOverpayment, "mode">;
  },
): OverpaymentComparison {
  const strip = { ...params, overpayments: [], recurringOverpayment: undefined };
  const withMode = (mode: OverpaymentMode): LoanParams => ({
    ...strip,
    overpayments: (plan.overpayments ?? []).map((o) => ({ ...o, mode })),
    ...(plan.recurring ? { recurringOverpayment: { ...plan.recurring, mode } } : {}),
  });
  const base = amortise(strip);
  const shorter = amortise(withMode("shorter"));
  const lower = amortise(withMode("lower"));
  return {
    base,
    shorter,
    lower,
    savedShorter: base.totalInterest.sub(shorter.totalInterest),
    savedLower: base.totalInterest.sub(lower.totalInterest),
  };
}

function overpaymentFor(params: LoanParams, month: number): Decimal {
  let total = ZERO;
  for (const o of params.overpayments ?? [])
    if (o.month === month) total = total.add(dec(o.amount));
  const rec = params.recurringOverpayment;
  if (rec && month >= rec.fromMonth && (rec.toMonth === undefined || month <= rec.toMonth)) {
    const every = rec.every ?? 1;
    if ((month - rec.fromMonth) % every === 0) total = total.add(dec(rec.amount));
  }
  return total.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

function modeFor(params: LoanParams, month: number): OverpaymentMode {
  const single = (params.overpayments ?? []).filter((o) => o.month === month).at(-1);
  return single?.mode ?? params.recurringOverpayment?.mode ?? "shorter";
}

function validate(p: LoanParams): void {
  const principal = dec(p.principal);
  if (principal.lte(0)) throw new RangeError("The loan amount must be positive");
  if (!Number.isInteger(p.months) || p.months < 1 || p.months > MAX_MONTHS) {
    throw new RangeError(`The term must be 1 to ${MAX_MONTHS} months`);
  }
  if (dec(p.annualRate).lt(0)) throw new RangeError("The rate cannot be negative");
  parseIsoDate(p.startDate);
  for (const c of p.rateChanges ?? []) {
    if (c.fromMonth < 1 || dec(c.annualRate).lt(0)) throw new RangeError("Invalid rate change");
  }
  for (const o of p.overpayments ?? []) {
    if (o.month < 1 || dec(o.amount).lt(0)) throw new RangeError("Invalid overpayment");
  }
}
