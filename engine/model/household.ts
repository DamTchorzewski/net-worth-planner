import * as z from "zod";
import { CURRENCY_CODES, type CurrencyCode } from "../money/currency";

// Zod probes `new Function` to compile faster parsers; the CSP forbids eval, so it stays interpreted.
z.config({ jitless: true });

/**
 * The household model: everything a plan is made of. It is plain JSON (amounts are decimal strings),
 * so it can live in IndexedDB, travel to a worker and be exported as a file; the schema validates it at
 * every border (storage, import, share link).
 */

const decimalString = z
  .string()
  .trim()
  .regex(/^-?\d+(\.\d+)?$/, "a decimal number with a dot, e.g. 1234.56");
const nonNegative = decimalString.refine((v) => !v.startsWith("-"), "must not be negative");
const percent = decimalString;
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "a date as YYYY-MM-DD");
const id = z.string().min(1).max(64);
const name = z.string().trim().min(1).max(120);
const currency = z.enum(CURRENCY_CODES as [CurrencyCode, ...CurrencyCode[]]);

export const ASSET_KINDS = [
  "cash",
  "savings",
  "etf",
  "stock",
  "bond",
  "treasury-bond",
  "real-estate",
  "crypto",
  "pension",
  "other",
] as const;
export type AssetKind = (typeof ASSET_KINDS)[number];

/** Polish tax-advantaged wrappers: IKE, IKZE and the employee capital plan PPK. */
export const WRAPPERS = ["none", "ike", "ikze", "ppk"] as const;
export type Wrapper = (typeof WRAPPERS)[number];

export const LIABILITY_KINDS = [
  "mortgage",
  "loan",
  "leasing",
  "instalments",
  "card",
  "other",
] as const;
export type LiabilityKind = (typeof LIABILITY_KINDS)[number];

/** Assets the projection may sell to cover a shortfall, in this order. */
export const LIQUID_ORDER: readonly AssetKind[] = [
  "cash",
  "savings",
  "treasury-bond",
  "bond",
  "etf",
  "stock",
  "crypto",
  "other",
];

export const personSchema = z.object({
  id,
  name,
  birthYear: z.number().int().min(1900).max(2100),
  retirementAge: z.number().int().min(30).max(100).default(65),
});

export const accountSchema = z.object({
  id,
  name,
  kind: z.enum(ASSET_KINDS),
  wrapper: z.enum(WRAPPERS).default("none"),
  currency,
  balance: decimalString,
  /** Expected nominal annual return in percent (for cash: the interest rate). */
  annualReturn: percent.default("0"),
  ownerId: id.optional(),
});

const overpaymentSchema = z.object({
  month: z.number().int().min(1),
  amount: nonNegative,
  mode: z.enum(["shorter", "lower"]),
});

export const loanSchema = z.object({
  principal: nonNegative,
  annualRate: percent,
  months: z.number().int().min(1).max(1200),
  type: z.enum(["equal", "decreasing"]),
  startDate: isoDate,
  interest: z.enum(["30/360", "actual/365"]).default("30/360"),
  rateChanges: z
    .array(z.object({ fromMonth: z.number().int().min(1), annualRate: percent }))
    .default([]),
  overpayments: z.array(overpaymentSchema).default([]),
  recurringOverpayment: z
    .object({
      amount: nonNegative,
      fromMonth: z.number().int().min(1),
      toMonth: z.number().int().min(1).optional(),
      every: z.number().int().min(1).max(12).optional(),
      mode: z.enum(["shorter", "lower"]),
    })
    .optional(),
});

export const liabilitySchema = z.object({
  id,
  name,
  kind: z.enum(LIABILITY_KINDS),
  currency,
  /** A scheduled loan; without it the liability is a plain balance that stays until changed. */
  loan: loanSchema.optional(),
  balance: nonNegative.default("0"),
  /** The asset it finances (a mortgage and its flat), for the net-worth view. */
  securedBy: id.optional(),
});

export const FLOW_KINDS = ["income", "expense"] as const;
/** How an income is taxed by a tax profile: the flow's category for incomes. */
export const INCOME_TYPES = ["employment", "b2b", "rental", "pension", "benefit", "other"] as const;
export type IncomeType = (typeof INCOME_TYPES)[number];
/** Suggested categories of expenses (the field is free text, these are the ones the UI offers). */
export const EXPENSE_CATEGORIES = [
  "living",
  "housing",
  "children",
  "transport",
  "health",
  "education",
  "leisure",
  "insurance",
  "saving",
  "other",
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

/** The tax profiles a plan can use: incomes entered net, Polish rules, or one flat rate. */
export const TAX_PROFILES = ["none", "pl", "generic"] as const;

/** How a sole-trader income (b2b) is taxed in Poland. */
export const businessSchema = z.object({
  /** Scale (12/32 %), flat tax (liniowy 19 %) or the lump sum on revenue (ryczałt). */
  form: z.enum(["scale", "linear", "lump"]).default("linear"),
  /** The lump-sum rate in percent: 12 for IT services, 15 for many services, 8.5 for some. */
  lumpRate: percent.default("12"),
  /** Social contributions: the full base, the preferential one (first 24 months), or none. */
  zus: z.enum(["full", "preferential", "none"]).default("full"),
  /** Business costs as a share of revenue, percent (not used by the lump sum). */
  costShare: percent.default("0"),
});

export const flowSchema = z.object({
  id,
  name,
  kind: z.enum(FLOW_KINDS),
  /** For incomes: how it is taxed (M3 tax plugins); for expenses: a category. */
  category: z.string().max(40).default("other"),
  amount: nonNegative,
  currency,
  every: z.enum(["month", "year"]),
  /** First and last month the flow is paid (inclusive); empty = from the plan start / until the end. */
  from: isoDate.optional(),
  to: isoDate.optional(),
  /** How the amount changes each year: with inflation, by a fixed rate, or not at all. */
  growth: z.enum(["inflation", "fixed", "none"]).default("inflation"),
  growthRate: percent.default("0"),
  ownerId: id.optional(),
  /** Where income lands or an expense is paid from; empty = the plan's main account. */
  accountId: id.optional(),
  /** Gross income taxed by a tax profile (M3); a net amount is taken as it is. */
  gross: z.boolean().default(false),
  /** Employment only: enrolled in PPK (needs a PPK account in the plan). */
  ppk: z.boolean().default(false),
  /** b2b incomes only: the tax form and contributions. */
  business: businessSchema.optional(),
  /** Expenses only: a saving that goes into this account (IKE, IKZE, a broker) instead of being spent. */
  toAccountId: id.optional(),
});

export const eventSchema = z.object({
  id,
  name,
  date: isoDate,
  /** Positive = money in (an inheritance), negative = money out (a car, a wedding). */
  amount: decimalString,
  currency,
  accountId: id.optional(),
});

export const goalSchema = z.object({
  id,
  name,
  target: nonNegative,
  currency,
  date: isoDate,
});

export const fxRateSchema = z.object({
  date: isoDate,
  base: currency,
  quote: currency,
  rate: decimalString,
  source: z.enum(["manual", "nbp"]).default("manual"),
});

export const snapshotSchema = z.object({
  date: isoDate,
  currency,
  assets: decimalString,
  liabilities: decimalString,
  netWorth: decimalString,
});

export const assumptionsSchema = z.object({
  /** Expected yearly inflation in percent (CPI). */
  inflation: percent.default("3"),
  /** The account that receives the yearly surplus and covers a deficit first. */
  mainAccountId: id.optional(),
  /** The flat rate of the generic tax profile, percent of gross income. */
  taxRate: percent.default("0"),
});

/** The most paths a plan can fork besides the baseline (four lines on one chart). */
export const MAX_SCENARIOS = 3;

/**
 * A path forked from the baseline. It stores only what differs: items added or replaced by id, items
 * removed, and assumption overrides. Everything it does not touch follows the baseline, so a change to
 * the baseline reaches every path.
 */
export const scenarioSchema = z.object({
  id,
  name,
  note: z.string().trim().max(500).default(""),
  upserts: z
    .object({
      accounts: z.array(accountSchema).default([]),
      liabilities: z.array(liabilitySchema).default([]),
      flows: z.array(flowSchema).default([]),
      events: z.array(eventSchema).default([]),
    })
    .default({ accounts: [], liabilities: [], flows: [], events: [] }),
  removed: z
    .object({
      accounts: z.array(id).default([]),
      liabilities: z.array(id).default([]),
      flows: z.array(id).default([]),
      events: z.array(id).default([]),
    })
    .default({ accounts: [], liabilities: [], flows: [], events: [] }),
  assumptions: z.object({ inflation: percent.optional(), taxRate: percent.optional() }).default({}),
  taxProfile: z.enum(TAX_PROFILES).optional(),
});

export const HOUSEHOLD_VERSION = 1;

export const householdSchema = z.object({
  version: z.literal(HOUSEHOLD_VERSION),
  id,
  name,
  baseCurrency: currency,
  /** The first day of the plan (usually today); projections start in its year. */
  startDate: isoDate,
  horizonYears: z.number().int().min(1).max(80),
  people: z.array(personSchema).default([]),
  accounts: z.array(accountSchema).default([]),
  liabilities: z.array(liabilitySchema).default([]),
  flows: z.array(flowSchema).default([]),
  events: z.array(eventSchema).default([]),
  goals: z.array(goalSchema).default([]),
  fxRates: z.array(fxRateSchema).default([]),
  snapshots: z.array(snapshotSchema).default([]),
  assumptions: assumptionsSchema.default({ inflation: "3", taxRate: "0" }),
  /** How gross incomes are taxed; empty or "none" = incomes are entered net. */
  taxProfile: z.enum(TAX_PROFILES).optional(),
  /** Paths forked from this plan (the plan itself is the baseline). */
  scenarios: z.array(scenarioSchema).max(MAX_SCENARIOS).default([]),
});

export type Person = z.infer<typeof personSchema>;
export type Account = z.infer<typeof accountSchema>;
export type Loan = z.infer<typeof loanSchema>;
export type Liability = z.infer<typeof liabilitySchema>;
export type Flow = z.infer<typeof flowSchema>;
export type Business = z.infer<typeof businessSchema>;
export type OneOffEvent = z.infer<typeof eventSchema>;
export type Goal = z.infer<typeof goalSchema>;
export type Snapshot = z.infer<typeof snapshotSchema>;
export type Assumptions = z.infer<typeof assumptionsSchema>;
export type Scenario = z.infer<typeof scenarioSchema>;
export type Household = z.infer<typeof householdSchema>;
export type HouseholdInput = z.input<typeof householdSchema>;

/** Validates and fills the defaults; throws a ZodError with the path of every problem. */
export function parseHousehold(input: unknown): Household {
  return householdSchema.parse(input);
}

/** An empty plan starting on `startDate` in `baseCurrency`. */
export function emptyHousehold(
  idValue: string,
  startDate: string,
  baseCurrency: CurrencyCode = "PLN",
  nameValue = "My plan",
): Household {
  return parseHousehold({
    version: HOUSEHOLD_VERSION,
    id: idValue,
    name: nameValue,
    baseCurrency,
    startDate,
    horizonYears: 40,
  });
}
