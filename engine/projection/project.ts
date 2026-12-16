import { amortise, type Schedule } from "../loans/amortisation";
import type { CurrencyCode } from "../money/currency";
import { Decimal, dec, ONE, pct, ZERO } from "../money/decimal";
import { FxTable } from "../money/fx";
import { Money } from "../money/money";
import { type Account, type Flow, type Household, LIQUID_ORDER } from "../model/household";
import { parseIsoDate, yearOf } from "../time/dates";

/** Gross incomes of one year by tax type, in the base currency, handed to a tax plugin. */
export interface YearIncome {
  year: number;
  /** Gross incomes by flow category (employment, b2b, rental, …). */
  byCategory: Record<string, Decimal>;
  /** The gross income flows with their amount and active months, for plugins that need details. */
  flows: { flow: Flow; amount: Decimal; months: number }[];
  /** Savings paid into accounts this year (IKZE contributions are deductible in Poland). */
  contributions: { flow: Flow; account: Account; amount: Decimal }[];
}

/** What a tax plugin returns for a year. */
export interface TaxOutcome {
  /** Taxes and contributions owed to the state. */
  total: Decimal;
  /** Taken from pay but saved for the household (the employee's PPK contribution). */
  withheld?: Decimal;
  /** Paid into accounts on the household's behalf (PPK: the employee's and the employer's part). */
  deposits?: { accountId: string; amount: Decimal }[];
}

/** The tax hook: what is due on the gross incomes of a year. */
export type TaxFn = (income: YearIncome) => TaxOutcome;

export interface ProjectionOptions {
  /** Taxes on gross incomes (the M3 plugins). Without it gross incomes are taken as they are. */
  tax?: TaxFn;
  /**
   * Tax on interest, percent, taken yearly from the growth of taxable deposits and bonds (Polish
   * "podatek Belki"). Shares and funds are taxed only when sold, which the projection does not model.
   */
  capitalGainsRate?: string;
  /** Overrides the plan's horizon. */
  years?: number;
}

export interface ProjectionYear {
  year: number;
  income: Money;
  expenses: Money;
  taxes: Money;
  /** Instalments and overpayments of all loans. */
  debtService: Money;
  interestPaid: Money;
  /** One-off events of the year (positive in, negative out). */
  events: Money;
  /** Paid into accounts instead of spent: savings flows, PPK contributions (employee and employer). */
  saved: Money;
  /** Tax on interest taken from the growth of taxable deposits and bonds. */
  capitalTax: Money;
  /** Taken from gross pay into savings by the tax plugin (the employee's PPK contribution). */
  withheld: Money;
  /** Income − expenses − taxes − withheld PPK − savings − debt service + events. */
  netCashFlow: Money;
  /** Investment growth of the year. */
  growth: Money;
  assets: Money;
  liabilities: Money;
  netWorth: Money;
  /** Net worth in money of the start year (deflated by the assumed inflation). */
  netWorthReal: Money;
  /** Balances at the end of the year by account id, unrounded decimal strings. */
  accounts: Record<string, string>;
  /** Liabilities at the end of the year by id. */
  debts: Record<string, string>;
  /** What each flow paid this year, by flow id, in the base currency (unrounded decimal strings). */
  flows: Record<string, string>;
  /** Paid into each account this year (savings flows, plugin deposits such as PPK), by account id. */
  deposits: Record<string, string>;
  /** The gross incomes and savings handed to the tax plugin (for the Taxes page). */
  taxInput: YearIncome;
  /** True when the liquid assets did not cover the year's deficit. */
  shortfall: boolean;
}

export interface Projection {
  currency: CurrencyCode;
  startYear: number;
  years: ProjectionYear[];
  /** The first year whose deficit the liquid assets could not cover, or null. */
  firstShortfallYear: number | null;
  /** The account that receives the yearly surplus (and the uncovered deficit). */
  mainAccountId: string | undefined;
  /** Balances on the start date in the base currency, by account id. */
  startBalances: Record<string, string>;
}

/**
 * The deterministic projection of a household, year by year, in exact decimals (ADR 0002).
 *
 * Conventions, chosen to be simple to explain and shown in the assumptions panel:
 * - foreign-currency amounts are converted at the latest known rate on the plan's start date and that
 *   rate is kept for the whole projection;
 * - a flow grows once a year (from the year after the plan starts) by inflation, a fixed rate or not at
 *   all; monthly flows count only the months between `from` and `to`; the start year counts the months
 *   from the plan's start month;
 * - accounts earn their annual return on the balance at the start of the year (in the start year only for
 *   its remaining months); the year's net cash flow
 *   is added at the end of the year (to the main account when positive; when negative it is taken from
 *   liquid assets in the order of LIQUID_ORDER);
 * - loans follow their exact schedules: the instalments and overpayments of the calendar year are the
 *   debt service; their balance at the year's end is the liability;
 * - real net worth divides by (1 + inflation)^(year − start year).
 */
export function project(household: Household, options: ProjectionOptions = {}): Projection {
  const base = household.baseCurrency;
  const startDate = household.startDate;
  const startYear = yearOf(startDate);
  const startMonth = parseIsoDate(startDate).m;
  const fx = new FxTable(household.fxRates);
  const toBase = (amount: Decimal, currency: CurrencyCode): Decimal =>
    currency === base ? amount : fx.convert(Money.of(amount, currency), base, startDate).amount;
  const inflation = pct(household.assumptions.inflation);
  const horizon = options.years ?? household.horizonYears;

  const balances = new Map<string, Decimal>(
    household.accounts.map((a) => [a.id, toBase(dec(a.balance), a.currency)]),
  );
  const accountById = new Map(household.accounts.map((a) => [a.id, a]));
  const startBalances = Object.fromEntries([...balances].map(([k, v]) => [k, v.toString()]));
  const mainId = pickMainAccount(household.accounts, household.assumptions.mainAccountId);

  // Each schedule is summed by calendar year once, not scanned again for every projected year.
  const schedules = new Map<string, LoanYears>();
  for (const l of household.liabilities) {
    if (l.loan) {
      schedules.set(
        l.id,
        cachedLoanYears({ ...l.loan, currency: l.currency }, l.loan.principal, startDate),
      );
    }
  }

  const years: ProjectionYear[] = [];
  let firstShortfallYear: number | null = null;
  const money = (d: Decimal) => Money.of(d, base).round();

  for (let i = 0; i < horizon; i++) {
    const year = startYear + i;

    // Incomes and expenses.
    let income = ZERO;
    let expenses = ZERO;
    let saved = ZERO;
    const incomeFlows: YearIncome["flows"] = [];
    const contributions: YearIncome["contributions"] = [];
    const byCategory: Record<string, Decimal> = {};
    const deposits = new Map<string, Decimal>();
    const flowAmounts: Record<string, string> = {};
    const deposit = (accountId: string, amount: Decimal) =>
      deposits.set(accountId, (deposits.get(accountId) ?? ZERO).add(amount));
    for (const flow of household.flows) {
      const amount = flowInYear(flow, year, startYear, startMonth, inflation);
      if (amount.isZero()) continue;
      const inBase = toBase(amount, flow.currency);
      flowAmounts[flow.id] = inBase.toString();
      if (flow.kind === "income") {
        income = income.add(inBase);
        if (flow.gross) {
          incomeFlows.push({
            flow,
            amount: inBase,
            months: flowMonthsInYear(flow, year, startYear, startMonth),
          });
          byCategory[flow.category] = (byCategory[flow.category] ?? ZERO).add(inBase);
        }
      } else if (flow.toAccountId && accountById.has(flow.toAccountId)) {
        saved = saved.add(inBase);
        deposit(flow.toAccountId, inBase);
        contributions.push({ flow, account: accountById.get(flow.toAccountId)!, amount: inBase });
      } else {
        expenses = expenses.add(inBase);
      }
    }
    let taxes = ZERO;
    let withheld = ZERO;
    const taxInput: YearIncome = { year, byCategory, flows: incomeFlows, contributions };
    if (options.tax && (incomeFlows.length > 0 || contributions.length > 0)) {
      const outcome = options.tax(taxInput);
      taxes = outcome.total;
      withheld = outcome.withheld ?? ZERO;
      for (const d of outcome.deposits ?? []) {
        if (!accountById.has(d.accountId)) continue;
        deposit(d.accountId, d.amount);
        saved = saved.add(d.amount);
      }
    }

    // Loans: instalments of this calendar year and the balance at its end.
    let debtService = ZERO;
    let interestPaid = ZERO;
    const debts: Record<string, string> = {};
    let liabilities = ZERO;
    for (const l of household.liabilities) {
      const schedule = schedules.get(l.id);
      let balance: Decimal;
      if (schedule) {
        const y = schedule.byYear.get(year);
        if (y) {
          debtService = debtService.add(toBase(y.paid, l.currency));
          interestPaid = interestPaid.add(toBase(y.interest, l.currency));
        }
        balance = balanceAtEndOf(schedule, year);
      } else {
        balance = dec(l.balance);
      }
      const inBase = toBase(balance, l.currency);
      debts[l.id] = inBase.toString();
      liabilities = liabilities.add(inBase);
    }

    // One-off events.
    let events = ZERO;
    for (const e of household.events) {
      if (yearOf(e.date) === year && e.date >= startDate)
        events = events.add(toBase(dec(e.amount), e.currency));
    }

    // Growth on the balances at the start of the year (the start year counts from the plan's month).
    let growth = ZERO;
    let capitalTax = ZERO;
    const fraction = i === 0 ? new Decimal(13 - startMonth).div(12) : ONE;
    const capitalRate = pct(options.capitalGainsRate ?? "0");
    for (const [accountId, balance] of balances) {
      const account = accountById.get(accountId)!;
      let g = balance.mul(pct(account.annualReturn)).mul(fraction);
      if (g.gt(0) && account.wrapper === "none" && INTEREST_KINDS.includes(account.kind)) {
        const t = g.mul(capitalRate);
        capitalTax = capitalTax.add(t);
        g = g.sub(t);
      }
      growth = growth.add(g);
      balances.set(accountId, balance.add(g).add(deposits.get(accountId) ?? ZERO));
    }

    // The year's net cash flow lands in the main account or is drawn from liquid assets.
    // Savings flows and PPK already went into their accounts above.
    const net = income
      .sub(expenses)
      .sub(taxes)
      .sub(withheld)
      .sub(contributionsTotal(contributions))
      .sub(debtService)
      .add(events);
    let shortfall = false;
    if (net.gte(0)) {
      if (mainId) balances.set(mainId, (balances.get(mainId) ?? ZERO).add(net));
    } else {
      let need = net.neg();
      for (const account of liquidAccounts(household.accounts, mainId)) {
        if (need.isZero()) break;
        const available = balances.get(account.id) ?? ZERO;
        if (available.lte(0)) continue;
        const take = Decimal.min(available, need);
        balances.set(account.id, available.sub(take));
        need = need.sub(take);
      }
      if (need.gt(0)) {
        shortfall = true;
        firstShortfallYear ??= year;
        // The uncovered deficit is debt: shown as a negative main balance, so net worth stays honest.
        if (mainId) balances.set(mainId, (balances.get(mainId) ?? ZERO).sub(need));
      }
    }

    let assets = ZERO;
    const accounts: Record<string, string> = {};
    for (const [accountId, balance] of balances) {
      accounts[accountId] = balance.toString();
      assets = assets.add(balance);
    }
    const netWorth = assets.sub(liabilities);
    const deflator = ONE.add(inflation).pow(i + 1);

    years.push({
      year,
      income: money(income),
      expenses: money(expenses),
      taxes: money(taxes),
      debtService: money(debtService),
      interestPaid: money(interestPaid),
      events: money(events),
      saved: money(saved),
      capitalTax: money(capitalTax),
      withheld: money(withheld),
      netCashFlow: money(net),
      growth: money(growth),
      assets: money(assets),
      liabilities: money(liabilities),
      netWorth: money(netWorth),
      netWorthReal: money(netWorth.div(deflator)),
      accounts,
      debts,
      flows: flowAmounts,
      deposits: Object.fromEntries([...deposits].map(([k, v]) => [k, v.toString()])),
      taxInput,
      shortfall,
    });
  }

  return {
    currency: base,
    startYear,
    years,
    firstShortfallYear,
    mainAccountId: mainId,
    startBalances,
  };
}

/** Deposits and bonds whose interest is taxed every year; funds and shares are taxed when sold. */
export const INTEREST_KINDS: readonly Account["kind"][] = [
  "cash",
  "savings",
  "bond",
  "treasury-bond",
];

function contributionsTotal(list: YearIncome["contributions"]): Decimal {
  return list.reduce((sum, c) => sum.add(c.amount), ZERO);
}

/** The months of `year` a flow is active in (a yearly flow counts its active months too). */
export function flowMonthsInYear(
  flow: Flow,
  year: number,
  startYear: number,
  startMonth: number,
): number {
  const first = flow.from ? parseIsoDate(flow.from) : null;
  const last = flow.to ? parseIsoDate(flow.to) : null;
  if ((first && first.y > year) || (last && last.y < year)) return 0;
  const fromMonth = Math.max(
    year === startYear ? startMonth : 1,
    first && first.y === year ? first.m : 1,
  );
  const toMonth = last && last.y === year ? last.m : 12;
  return Math.max(0, toMonth - fromMonth + 1);
}

/** The amount a flow pays in `year`, before currency conversion. */
export function flowInYear(
  flow: Flow,
  year: number,
  startYear: number,
  startMonth: number,
  inflation: Decimal,
): Decimal {
  const first = flow.from ? parseIsoDate(flow.from) : null;
  const last = flow.to ? parseIsoDate(flow.to) : null;
  const fromMonth = Math.max(
    year === startYear ? startMonth : 1,
    first && first.y === year ? first.m : 1,
  );
  const toMonth = last && last.y === year ? last.m : 12;
  if ((first && first.y > year) || (last && last.y < year) || toMonth < fromMonth) return ZERO;

  const rate =
    flow.growth === "inflation" ? inflation : flow.growth === "fixed" ? pct(flow.growthRate) : ZERO;
  const grown = dec(flow.amount).mul(ONE.add(rate).pow(year - startYear));
  if (flow.every === "month") return grown.mul(toMonth - fromMonth + 1);
  // A yearly flow is paid once, in its first active month.
  return grown;
}

interface LoanYears {
  /** Payments (instalments and overpayments) and interest of rows on or after the plan's start. */
  byYear: Map<number, { paid: Decimal; interest: Decimal; balance: Decimal }>;
  principal: Decimal;
  firstYear: number;
  lastYear: number;
}

/** A schedule summed by calendar year in one pass. */
/**
 * Loan schedules by their terms and the plan's start: scenario paths and stress tests usually share
 * the same loans, and a 30-year schedule is hundreds of decimal rows. Entries are immutable.
 */
const loanCache = new Map<string, LoanYears>();
function cachedLoanYears(
  params: Parameters<typeof amortise>[0],
  principal: string,
  startDate: string,
): LoanYears {
  const key = JSON.stringify([params, startDate]);
  let hit = loanCache.get(key);
  if (!hit) {
    hit = loanYears(amortise(params), principal, startDate);
    if (loanCache.size >= 64) loanCache.delete(loanCache.keys().next().value!);
    loanCache.set(key, hit);
  }
  return hit;
}

function loanYears(schedule: Schedule, principal: string, startDate: string): LoanYears {
  const byYear: LoanYears["byYear"] = new Map();
  let firstYear = Infinity;
  let lastYear = -Infinity;
  for (const row of schedule.rows) {
    const y = yearOf(row.date);
    firstYear = Math.min(firstYear, y);
    lastYear = Math.max(lastYear, y);
    const entry = byYear.get(y) ?? { paid: ZERO, interest: ZERO, balance: ZERO };
    if (row.date >= startDate) {
      entry.paid = entry.paid.add(row.payment.amount).add(row.overpayment.amount);
      entry.interest = entry.interest.add(row.interest.amount);
    }
    entry.balance = row.balance.amount;
    byYear.set(y, entry);
  }
  return { byYear, principal: dec(principal), firstYear, lastYear };
}

/** The balance after the last instalment paid in or before `year` (the full principal before the first). */
function balanceAtEndOf(loan: LoanYears, year: number): Decimal {
  if (year < loan.firstYear) return loan.principal;
  if (year >= loan.lastYear) return loan.byYear.get(loan.lastYear)?.balance ?? loan.principal;
  for (let y = year; y >= loan.firstYear; y--) {
    const entry = loan.byYear.get(y);
    if (entry) return entry.balance;
  }
  return loan.principal;
}

function pickMainAccount(accounts: readonly Account[], preferred?: string): string | undefined {
  if (preferred && accounts.some((a) => a.id === preferred)) return preferred;
  return (
    accounts.find((a) => a.kind === "cash")?.id ??
    accounts.find((a) => a.kind === "savings")?.id ??
    accounts[0]?.id
  );
}

/** Liquid accounts in the order a deficit draws on them: the main account first. */
export function liquidAccounts(accounts: readonly Account[], mainId?: string): Account[] {
  const rank = (a: Account) => {
    const r = LIQUID_ORDER.indexOf(a.kind);
    return r < 0 ? Number.POSITIVE_INFINITY : r;
  };
  return accounts
    .filter((a) => a.wrapper === "none" && LIQUID_ORDER.includes(a.kind))
    .sort((a, b) => (a.id === mainId ? -1 : b.id === mainId ? 1 : rank(a) - rank(b)));
}
