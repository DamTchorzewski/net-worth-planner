import { amortise } from "../loans/amortisation";
import type { CurrencyCode } from "../money/currency";
import { dec, ZERO, type Decimal } from "../money/decimal";
import { FxTable } from "../money/fx";
import { Money } from "../money/money";
import type { AssetKind, Household, Liability } from "./household";

export interface NetWorthLine {
  id: string;
  name: string;
  /** In its own currency. */
  amount: Money;
  /** In the base currency, or null when no rate is known. */
  inBase: Money | null;
}

export interface NetWorth {
  date: string;
  currency: CurrencyCode;
  assets: Money;
  liabilities: Money;
  netWorth: Money;
  accounts: NetWorthLine[];
  debts: NetWorthLine[];
  /** Asset totals by kind, in the base currency. */
  byKind: Partial<Record<AssetKind, Money>>;
  /** Currencies with no rate on or before the date; their lines are left out of the totals. */
  missingRates: CurrencyCode[];
}

/** The outstanding balance of a liability on `date`: from its schedule, or its plain balance. */
export function liabilityBalanceOn(liability: Liability, date: string): Money {
  if (!liability.loan) return Money.of(liability.balance, liability.currency);
  if (date < liability.loan.startDate) return Money.zero(liability.currency);
  let balance: Decimal = dec(liability.loan.principal);
  for (const row of amortise({ ...liability.loan, currency: liability.currency }).rows) {
    if (row.date > date) break;
    balance = row.balance.amount;
  }
  return Money.of(balance, liability.currency);
}

/** What the household owns and owes on `date`, converted with the rates known on that date. */
export function netWorthOn(household: Household, date: string): NetWorth {
  const base = household.baseCurrency;
  const fx = new FxTable(household.fxRates);
  const missing = new Set<CurrencyCode>();
  const convert = (m: Money): Money | null => {
    if (m.currency === base) return m;
    try {
      return fx.convert(m, base, date);
    } catch {
      missing.add(m.currency);
      return null;
    }
  };

  let assets = ZERO;
  const byKind: Partial<Record<AssetKind, Money>> = {};
  const accounts = household.accounts.map((a) => {
    const amount = Money.of(a.balance, a.currency);
    const inBase = convert(amount);
    if (inBase) {
      assets = assets.add(inBase.amount);
      byKind[a.kind] = (byKind[a.kind] ?? Money.zero(base)).add(inBase);
    }
    return { id: a.id, name: a.name, amount, inBase };
  });

  let liabilities = ZERO;
  const debts = household.liabilities.map((l) => {
    const amount = liabilityBalanceOn(l, date);
    const inBase = convert(amount);
    if (inBase) liabilities = liabilities.add(inBase.amount);
    return { id: l.id, name: l.name, amount, inBase };
  });

  return {
    date,
    currency: base,
    assets: Money.of(assets, base).round(),
    liabilities: Money.of(liabilities, base).round(),
    netWorth: Money.of(assets.sub(liabilities), base).round(),
    accounts,
    debts,
    byKind,
    missingRates: [...missing],
  };
}
