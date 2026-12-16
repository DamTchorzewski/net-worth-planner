/**
 * Polish personal tax and contribution parameters, one object per tax year. Every number cites the act
 * or announcement it comes from; a new year is a new object (and a test with a worked example), never an
 * edit of an old one. Amounts are decimal strings in PLN; rates are percent.
 */
export interface Source {
  title: string;
  url: string;
}

export interface PlRules {
  year: number;
  /** PIT scale (art. 27 ustawy o PIT). */
  scale: {
    lowRate: string;
    highRate: string;
    threshold: string;
    /** The tax-reducing amount (kwota zmniejszająca podatek): 12 % of the 30 000 zł tax-free amount. */
    reducingAmount: string;
    /** Solidarity levy (danina solidarnościowa, art. 30h) on income above the threshold. */
    solidarityRate: string;
    solidarityThreshold: string;
  };
  /** Flat tax on business income (podatek liniowy, art. 30c). */
  linearRate: string;
  /** Capital gains and interest (podatek Belki, art. 30a and 30b). */
  capitalGainsRate: string;
  /** Private rental under the lump-sum tax (art. 12 ust. 1 pkt 3 lit. a ustawy o ryczałcie). */
  rental: { lowRate: string; highRate: string; threshold: string };
  /** Deductible employee costs (koszty uzyskania przychodu, art. 22 ust. 2): one employer, a year. */
  employeeCosts: string;
  social: {
    /** Employee shares of the social insurance (ustawa o systemie ubezpieczeń społecznych, art. 22). */
    employeePension: string;
    employeeDisability: string;
    employeeSickness: string;
    /** The yearly cap of the pension and disability base: 30 × the forecast average wage. */
    annualCap: string;
    /** Self-employed: the monthly base (60 % of the forecast average wage) and its rates. */
    selfEmployedBase: string;
    preferentialBase: string;
    selfEmployedPension: string;
    selfEmployedDisability: string;
    selfEmployedSickness: string;
    selfEmployedAccident: string;
    /** Labour Fund; not paid on the preferential base. */
    labourFund: string;
  };
  health: {
    /** Employees and pensioners: 9 % of the base after social contributions, not deductible since 2022. */
    rate: string;
    /** Business on the scale: 9 % of income; flat tax: 4.9 %. */
    linearRate: string;
    /** The monthly minimum for the scale and the flat tax (9 % of the minimum wage). */
    minimumMonthly: string;
    /** The yearly cap of the health contribution a flat-tax payer may deduct. */
    linearDeductionCap: string;
    /** Lump-sum payers: monthly contribution by yearly revenue (less social contributions). */
    lump: { upTo60k: string; upTo300k: string; above: string };
    /** Lump-sum payers deduct this share of the health contribution paid from revenue. */
    lumpDeductibleShare: string;
  };
  ppk: { employee: string; employer: string };
  limits: { ike: string; ikze: string; ikzeSelfEmployed: string };
  sources: Source[];
}

const ISAP_PIT = "https://isap.sejm.gov.pl/isap.nsf/DocDetails.xsp?id=WDU19910800350";

export const PL_2026: PlRules = {
  year: 2026,
  scale: {
    lowRate: "12",
    highRate: "32",
    threshold: "120000",
    reducingAmount: "3600",
    solidarityRate: "4",
    solidarityThreshold: "1000000",
  },
  linearRate: "19",
  capitalGainsRate: "19",
  rental: { lowRate: "8.5", highRate: "12.5", threshold: "100000" },
  employeeCosts: "3000",
  social: {
    employeePension: "9.76",
    employeeDisability: "1.5",
    employeeSickness: "2.45",
    annualCap: "282600",
    selfEmployedBase: "5652",
    preferentialBase: "1441.80",
    selfEmployedPension: "19.52",
    selfEmployedDisability: "8",
    selfEmployedSickness: "2.45",
    selfEmployedAccident: "1.67",
    labourFund: "2.45",
  },
  health: {
    rate: "9",
    linearRate: "4.9",
    minimumMonthly: "432.54",
    linearDeductionCap: "14100",
    lump: { upTo60k: "498.35", upTo300k: "830.58", above: "1495.04" },
    lumpDeductibleShare: "50",
  },
  ppk: { employee: "2", employer: "1.5" },
  limits: { ike: "28260", ikze: "11304", ikzeSelfEmployed: "16956" },
  sources: [
    {
      title: "Ustawa o podatku dochodowym od osób fizycznych (art. 22, 27, 30a–30c, 30h)",
      url: ISAP_PIT,
    },
    {
      title: "Ustawa o zryczałtowanym podatku dochodowym (art. 12)",
      url: "https://isap.sejm.gov.pl/isap.nsf/DocDetails.xsp?id=WDU19981440930",
    },
    {
      title: "Ustawa o systemie ubezpieczeń społecznych (art. 18–22)",
      url: "https://isap.sejm.gov.pl/isap.nsf/DocDetails.xsp?id=WDU19981370887",
    },
    {
      title: "Ustawa o świadczeniach opieki zdrowotnej (art. 79–81)",
      url: "https://isap.sejm.gov.pl/isap.nsf/DocDetails.xsp?id=WDU20042102135",
    },
    {
      title:
        "ZUS: roczna podstawa wymiaru składek emerytalnej i rentowych (282 600 zł w 2026, M.P. 2025 poz. 1206)",
      url: "https://www.zus.pl/baza-wiedzy/skladki-wskazniki-odsetki/wskazniki/roczna-podstawa-wymiaru-skladek-na-ubezpieczenia-emerytalne-i-rentowe-od-1999-r",
    },
    {
      title:
        "ZUS: wysokość składek na ubezpieczenia społeczne (podstawa 5652 zł, preferencyjna 1441,80 zł)",
      url: "https://www.zus.pl/baza-wiedzy/skladki-wskazniki-odsetki/skladki/wysokosc-skladek-na-ubezpieczenia-spoleczne",
    },
    {
      title:
        "Podatki.gov.pl: odliczenie składek na ubezpieczenie zdrowotne (limit 14 100 zł w 2026)",
      url: "https://www.podatki.gov.pl/ulgi-i-odliczenia/odliczenie-skladek-na-ubezpieczenie-zdrowotne-pit/",
    },
    {
      title: "Gov.pl: IKE i IKZE, limity wpłat w 2026 (28 260 zł, 11 304 zł, 16 956 zł)",
      url: "https://www.gov.pl/web/rodzina/ike-limit-wplat",
    },
    {
      title: "Ustawa o pracowniczych planach kapitałowych (art. 26–27)",
      url: "https://isap.sejm.gov.pl/isap.nsf/DocDetails.xsp?id=WDU20180002215",
    },
  ],
};

/** Every year WealthLab has rules for, oldest first. */
export const PL_RULES: readonly PlRules[] = [PL_2026];

/**
 * The rules for `year`: its own, or the nearest known year (later years keep the last known thresholds,
 * which is what the law does until it is changed). `exact` is false when another year's rules stand in.
 */
export function plRulesFor(year: number): { rules: PlRules; exact: boolean } {
  const own = PL_RULES.find((r) => r.year === year);
  if (own) return { rules: own, exact: true };
  const earlier = PL_RULES.filter((r) => r.year < year).at(-1);
  return { rules: earlier ?? PL_RULES[0]!, exact: false };
}
