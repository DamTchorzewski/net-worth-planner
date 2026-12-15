import { addMonths, parseIsoDate, toIso } from "../time/dates";
import { type Household, HOUSEHOLD_VERSION, parseHousehold } from "./household";

const NAMES = {
  en: {
    household: "Anna & Piotr",
    currentAccount: "Current account",
    savingsAccount: "Savings account",
    treasuryBondsEdo: "Treasury bonds EDO",
    ikeEtf: "IKE (ETF)",
    ikzeBonds: "IKZE (bonds)",
    dollarAccount: "Dollar account",
    flat: "Flat in Kraków",
    mortgage: "Mortgage",
    carLoan: "Car loan",
    annaSalary: "Anna: salary (gross)",
    piotrInvoices: "Piotr: B2B invoices",
    ikeSaving: "Anna: IKE contribution",
    ikzeSaving: "Piotr: IKZE contribution",
    livingCosts: "Living costs",
    nurseryAndSchool: "Nursery and school",
    carRunningCosts: "Car running costs",
    holidays: "Holidays",
    insurance: "Insurance",
    nextCar: "Next car",
    renovation: "Renovation",
    financialIndependence: "Financial independence",
    pathOverpay: "Overpay the mortgage",
    pathOverpayNote: "1 500 a month on top of the instalment, for a shorter term.",
    pathInvest: "Invest 3 000 more",
    pathInvestNote: "3 000 a month into ETFs, holidays cut to 8 000 a year.",
    etfSaving: "Monthly ETF purchase",
    pathB2b: "Lump sum and a sabbatical",
    pathB2bNote: "Piotr moves to the 12% lump sum and takes a year off in three years.",
    sabbatical: "Sabbatical",
  },
  pl: {
    household: "Anna i Piotr",
    currentAccount: "Konto osobiste",
    savingsAccount: "Konto oszczędnościowe",
    treasuryBondsEdo: "Obligacje skarbowe EDO",
    ikeEtf: "IKE (ETF)",
    ikzeBonds: "IKZE (obligacje)",
    dollarAccount: "Konto dolarowe",
    flat: "Mieszkanie w Krakowie",
    mortgage: "Kredyt hipoteczny",
    carLoan: "Kredyt na samochód",
    annaSalary: "Anna: pensja (brutto)",
    piotrInvoices: "Piotr: faktury B2B",
    ikeSaving: "Anna: wpłata na IKE",
    ikzeSaving: "Piotr: wpłata na IKZE",
    livingCosts: "Koszty życia",
    nurseryAndSchool: "Żłobek i szkoła",
    carRunningCosts: "Utrzymanie samochodu",
    holidays: "Wakacje",
    insurance: "Ubezpieczenia",
    nextCar: "Kolejny samochód",
    renovation: "Remont",
    financialIndependence: "Niezależność finansowa",
    pathOverpay: "Nadpłata hipoteki",
    pathOverpayNote: "1 500 zł miesięcznie ponad ratę, na skrócenie okresu.",
    pathInvest: "Inwestuj 3 000 więcej",
    pathInvestNote: "3 000 zł miesięcznie w ETF, wakacje ograniczone do 8 000 zł rocznie.",
    etfSaving: "Comiesięczny zakup ETF",
    pathB2b: "Ryczałt i rok przerwy",
    pathB2bNote: "Piotr przechodzi na ryczałt 12% i za trzy lata robi rok przerwy.",
    sabbatical: "Rok przerwy",
  },
} as const;

export type SampleLanguage = keyof typeof NAMES;

/**
 * The sample household of the live demo: a Polish couple in their mid-thirties with a mortgage, a
 * leased car, savings across IKE, IKZE, PPK, ETFs and treasury bonds, and a few dollars. Every figure
 * is invented and round on purpose; nobody real is described.
 */
export function sampleHousehold(
  today: string,
  id = "main",
  language: SampleLanguage = "en",
): Household {
  const n = NAMES[language];
  const { y } = parseIsoDate(today);
  const start = toIso(y, parseIsoDate(today).m, 1);
  const mortgage = {
    id: "mortgage",
    name: n.mortgage,
    kind: "mortgage" as const,
    currency: "PLN" as const,
    securedBy: "flat",
    loan: {
      principal: "520000",
      annualRate: "6.9",
      months: 300,
      type: "equal" as const,
      startDate: addMonths(start, -42),
      interest: "actual/365" as const,
    },
  };
  const piotrPay = {
    id: "piotr-pay",
    name: n.piotrInvoices,
    kind: "income" as const,
    category: "b2b",
    gross: true,
    business: { form: "linear" as const, zus: "full" as const, costShare: "5" },
    amount: "14500",
    currency: "PLN" as const,
    every: "month" as const,
    growth: "fixed" as const,
    growthRate: "3.5",
    ownerId: "piotr",
  };
  const holidays = {
    id: "holidays",
    name: n.holidays,
    kind: "expense" as const,
    category: "leisure",
    amount: "14000",
    currency: "PLN" as const,
    every: "year" as const,
  };
  return parseHousehold({
    version: HOUSEHOLD_VERSION,
    id,
    name: n.household,
    baseCurrency: "PLN",
    startDate: start,
    horizonYears: 40,
    people: [
      { id: "anna", name: "Anna", birthYear: y - 34, retirementAge: 65 },
      { id: "piotr", name: "Piotr", birthYear: y - 36, retirementAge: 65 },
    ],
    accounts: [
      {
        id: "ror",
        name: n.currentAccount,
        kind: "cash",
        currency: "PLN",
        balance: "18500",
        annualReturn: "0",
      },
      {
        id: "savings",
        name: n.savingsAccount,
        kind: "savings",
        currency: "PLN",
        balance: "42000",
        annualReturn: "4.5",
      },
      {
        id: "edo",
        name: n.treasuryBondsEdo,
        kind: "treasury-bond",
        currency: "PLN",
        balance: "30000",
        annualReturn: "5.5",
      },
      {
        id: "etf",
        name: "ETF MSCI World",
        kind: "etf",
        currency: "PLN",
        balance: "86000",
        annualReturn: "6.5",
      },
      {
        id: "ike",
        name: n.ikeEtf,
        kind: "etf",
        wrapper: "ike",
        currency: "PLN",
        balance: "41000",
        annualReturn: "6.5",
        ownerId: "anna",
      },
      {
        id: "ikze",
        name: n.ikzeBonds,
        kind: "bond",
        wrapper: "ikze",
        currency: "PLN",
        balance: "17500",
        annualReturn: "5",
        ownerId: "piotr",
      },
      {
        id: "ppk",
        name: "PPK",
        kind: "pension",
        wrapper: "ppk",
        currency: "PLN",
        balance: "23800",
        annualReturn: "5.5",
        ownerId: "anna",
      },
      {
        id: "usd",
        name: n.dollarAccount,
        kind: "cash",
        currency: "USD",
        balance: "2500",
        annualReturn: "0",
      },
      {
        id: "flat",
        name: n.flat,
        kind: "real-estate",
        currency: "PLN",
        balance: "780000",
        annualReturn: "3",
      },
    ],
    liabilities: [
      mortgage,
      {
        id: "car",
        name: n.carLoan,
        kind: "loan",
        currency: "PLN",
        loan: {
          principal: "64000",
          annualRate: "8.9",
          months: 48,
          type: "equal",
          startDate: addMonths(start, -10),
        },
      },
    ],
    flows: [
      {
        id: "anna-pay",
        name: n.annaSalary,
        kind: "income",
        category: "employment",
        gross: true,
        ppk: true,
        amount: "16000",
        currency: "PLN",
        every: "month",
        growth: "fixed",
        growthRate: "4",
        ownerId: "anna",
      },
      piotrPay,
      {
        id: "ike-in",
        name: n.ikeSaving,
        kind: "expense",
        category: "saving",
        amount: "500",
        currency: "PLN",
        every: "month",
        toAccountId: "ike",
        ownerId: "anna",
      },
      {
        id: "ikze-in",
        name: n.ikzeSaving,
        kind: "expense",
        category: "saving",
        amount: "900",
        currency: "PLN",
        every: "month",
        toAccountId: "ikze",
        ownerId: "piotr",
      },
      {
        id: "living",
        name: n.livingCosts,
        kind: "expense",
        category: "living",
        amount: "6800",
        currency: "PLN",
        every: "month",
      },
      {
        id: "kids",
        name: n.nurseryAndSchool,
        kind: "expense",
        category: "children",
        amount: "1900",
        currency: "PLN",
        every: "month",
        to: toIso(y + 16, 6, 30),
      },
      {
        id: "car-costs",
        name: n.carRunningCosts,
        kind: "expense",
        category: "transport",
        amount: "850",
        currency: "PLN",
        every: "month",
      },
      holidays,
      {
        id: "insurance",
        name: n.insurance,
        kind: "expense",
        category: "insurance",
        amount: "3200",
        currency: "PLN",
        every: "year",
      },
    ],
    events: [
      {
        id: "new-car",
        name: n.nextCar,
        date: toIso(y + 4, 5, 1),
        amount: "-95000",
        currency: "PLN",
      },
      {
        id: "roof",
        name: n.renovation,
        date: toIso(y + 9, 4, 1),
        amount: "-60000",
        currency: "PLN",
      },
    ],
    goals: [
      {
        id: "fi",
        name: n.financialIndependence,
        target: "3000000",
        currency: "PLN",
        date: toIso(y + 20, 12, 31),
      },
    ],
    fxRates: [
      { date: start, base: "USD", quote: "PLN", rate: "3.65", source: "manual" },
      { date: start, base: "EUR", quote: "PLN", rate: "4.22", source: "manual" },
    ],
    snapshots: history(start),
    assumptions: { inflation: "3", mainAccountId: "ror" },
    taxProfile: "pl",
    scenarios: [
      {
        id: "overpay",
        name: n.pathOverpay,
        note: n.pathOverpayNote,
        upserts: {
          liabilities: [
            {
              ...mortgage,
              loan: {
                ...mortgage.loan,
                recurringOverpayment: { amount: "1500", fromMonth: 43, mode: "shorter" },
              },
            },
          ],
        },
      },
      {
        id: "invest",
        name: n.pathInvest,
        note: n.pathInvestNote,
        upserts: {
          flows: [
            {
              id: "etf-in",
              name: n.etfSaving,
              kind: "expense",
              category: "saving",
              amount: "3000",
              currency: "PLN",
              every: "month",
              toAccountId: "etf",
            },
            { ...holidays, amount: "8000" },
          ],
        },
      },
      {
        id: "b2b",
        name: n.pathB2b,
        note: n.pathB2bNote,
        upserts: {
          flows: [{ ...piotrPay, business: { form: "lump", lumpRate: "12", zus: "full" } }],
          events: [
            {
              id: "sabbatical",
              name: n.sabbatical,
              date: toIso(y + 3, 1, 1),
              amount: "-90000",
              currency: "PLN",
            },
          ],
        },
      },
    ],
  });
}

/**
 * Two years of quarterly net-worth snapshots before the plan's start, so the demo's history chart has
 * a line. Invented figures that end near the sample's own totals (assets about 1.05 M, debts 0.54 M).
 */
function history(start: string) {
  // Share of today's assets in each quarter, oldest first: markets dip in the third quarter.
  const shares = [0.884, 0.897, 0.889, 0.918, 0.936, 0.951, 0.968, 0.987];
  return shares.map((share, i) => {
    const quarters = shares.length - i;
    const assets = Math.round(1_047_900 * share);
    const liabilities = 541_800 + 6_200 * quarters;
    return {
      date: addMonths(start, -3 * quarters),
      currency: "PLN" as const,
      assets: String(assets),
      liabilities: String(liabilities),
      netWorth: String(assets - liabilities),
    };
  });
}
