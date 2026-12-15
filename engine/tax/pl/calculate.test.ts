import { describe, expect, it } from "vitest";
import { dec, ZERO } from "../../money/decimal";
import { businessSocialMonthly, type PlPersonIncome, plPersonTax, scaleTax } from "./calculate";
import { PL_2026, plRulesFor } from "./rules";

const nobody: PlPersonIncome = {
  employment: [],
  business: [],
  rental: ZERO,
  pension: ZERO,
  ikze: ZERO,
};
const tax = (patch: Partial<PlPersonIncome>) => plPersonTax({ ...nobody, ...patch }, PL_2026);
const fixed = (d: { toFixed(n: number): string }) => d.toFixed(2);

/*
 * Worked examples, computed by hand from the 2026 parameters with the statutory rounding (contributions
 * to the grosz, tax bases and taxes to the złoty). The arithmetic is written next to each figure so a
 * reviewer can redo it with a calculator.
 */
describe("Polish tax 2026: employment (umowa o pracę)", () => {
  it("120 000 zł a year: below the 32 % threshold", () => {
    const r = tax({ employment: [{ gross: dec(120000), ppk: false }] });
    // social: 120000 × (9.76 + 1.5 + 2.45) % = 11712 + 1800 + 2940
    expect(fixed(r.social)).toBe("16452.00");
    // health: (120000 − 16452) × 9 %
    expect(fixed(r.health)).toBe("9319.32");
    // base: 120000 − 16452 − 3000 costs = 100548; tax: 12 % − 3600 = 8465.76 → 8466
    expect(fixed(r.scaleBase)).toBe("100548.00");
    expect(fixed(r.scaleTax)).toBe("8466.00");
    expect(fixed(r.net)).toBe("85762.68");
  });

  it("300 000 zł a year: the 30× cap stops pension and disability contributions at 282 600 zł", () => {
    const r = tax({ employment: [{ gross: dec(300000), ppk: false }] });
    // 282600 × 9.76 % = 27581.76; 282600 × 1.5 % = 4239; 300000 × 2.45 % = 7350
    expect(fixed(r.social)).toBe("39170.76");
    // (300000 − 39170.76) × 9 % = 23474.6316
    expect(fixed(r.health)).toBe("23474.63");
    // base 257829.24 → 257829; 14400 − 3600 + (257829 − 120000) × 32 % = 54905.28 → 54905
    expect(fixed(r.scaleTax)).toBe("54905.00");
  });

  it("PPK: the employer's 1.5 % is taxable income, the employee's 2 % is withheld", () => {
    const r = tax({ employment: [{ gross: dec(120000), ppk: true }] });
    expect(fixed(r.ppkEmployer)).toBe("1800.00");
    expect(fixed(r.ppkEmployee)).toBe("2400.00");
    // base 100548 + 1800 = 102348; 12 % − 3600 = 8681.76 → 8682
    expect(fixed(r.scaleTax)).toBe("8682.00");
  });

  it("IKZE contributions lower the base up to the 11 304 zł limit", () => {
    const r = tax({ employment: [{ gross: dec(120000), ppk: false }], ikze: dec(20000) });
    expect(fixed(r.ikzeDeducted)).toBe("11304.00");
    // 100548 − 11304 = 89244; 12 % − 3600 = 7109.28 → 7109
    expect(fixed(r.scaleTax)).toBe("7109.00");
  });

  it("a small income pays no scale tax below 30 000 zł", () => {
    expect(fixed(scaleTax(dec(30000), PL_2026))).toBe("0.00");
    expect(fixed(scaleTax(dec(29000), PL_2026))).toBe("0.00");
    expect(fixed(scaleTax(dec(30001), PL_2026))).toBe("0.00"); // 3600.12 − 3600 = 0.12 → 0
    expect(fixed(scaleTax(dec(30010), PL_2026))).toBe("1.00"); // 1.20 → 1
  });
});

describe("Polish tax 2026: business (JDG)", () => {
  it("the monthly social contributions match the ZUS tables", () => {
    // 5652 × 19.52 % = 1103.27, × 8 % = 452.16, × 2.45 % = 138.47, × 1.67 % = 94.39, FP × 2.45 % = 138.47
    expect(fixed(businessSocialMonthly("full", PL_2026))).toBe("1926.76");
    // 1441.80 × (19.52, 8, 2.45, 1.67) % = 281.44 + 115.34 + 35.32 + 24.08, no Labour Fund
    expect(fixed(businessSocialMonthly("preferential", PL_2026))).toBe("456.18");
    expect(fixed(businessSocialMonthly("none", PL_2026))).toBe("0.00");
  });

  it("flat tax 19 % on 240 000 zł revenue, health 4.9 % deducted", () => {
    const r = tax({
      business: [
        {
          revenue: dec(240000),
          form: "linear",
          lumpRate: dec(12),
          zus: "full",
          costShare: ZERO,
          months: 12,
        },
      ],
    });
    expect(fixed(r.social)).toBe("23121.12"); // 1926.76 × 12
    // income 216878.88 × 4.9 % = 10627.07
    expect(fixed(r.health)).toBe("10627.07");
    // (216878.88 − 10627.07) = 206251.81 → 206252 × 19 % = 39187.88 → 39188
    expect(fixed(r.linearTax)).toBe("39188.00");
  });

  it("flat tax: a low income pays the minimum health contribution", () => {
    const r = tax({
      business: [
        {
          revenue: dec(60000),
          form: "linear",
          lumpRate: dec(12),
          zus: "none",
          costShare: dec(50),
          months: 12,
        },
      ],
    });
    // 4.9 % of 30000 = 1470 < 432.54 × 12 = 5190.48
    expect(fixed(r.health)).toBe("5190.48");
  });

  it("flat tax: the health deduction stops at 14 100 zł", () => {
    const r = tax({
      business: [
        {
          revenue: dec(500000),
          form: "linear",
          lumpRate: dec(12),
          zus: "none",
          costShare: ZERO,
          months: 12,
        },
      ],
    });
    expect(fixed(r.health)).toBe("24500.00"); // 500000 × 4.9 %
    // (500000 − 14100) × 19 % = 92321
    expect(fixed(r.linearTax)).toBe("92321.00");
  });

  it("lump sum 12 % on 200 000 zł revenue: health by the middle band, half of it deducted", () => {
    const r = tax({
      business: [
        {
          revenue: dec(200000),
          form: "lump",
          lumpRate: dec(12),
          zus: "full",
          costShare: ZERO,
          months: 12,
        },
      ],
    });
    // revenue less social 176878.88 is between 60 000 and 300 000 → 830.58 × 12
    expect(fixed(r.health)).toBe("9966.96");
    // 176878.88 − 4983.48 = 171895.40 → 171895 × 12 % = 20627.40 → 20627
    expect(fixed(r.lumpTax)).toBe("20627.00");
  });

  it("scale: business income joins the employment income in one scale", () => {
    const r = tax({
      employment: [{ gross: dec(60000), ppk: false }],
      business: [
        {
          revenue: dec(100000),
          form: "scale",
          lumpRate: dec(12),
          zus: "none",
          costShare: ZERO,
          months: 12,
        },
      ],
    });
    // employment base 60000 − 8226 − 3000 = 48774; business 100000; together 148774
    expect(fixed(r.scaleBase)).toBe("148774.00");
    // 14400 − 3600 + 28774 × 32 % = 20007.68 → 20008
    expect(fixed(r.scaleTax)).toBe("20008.00");
  });
});

describe("Polish tax 2026: rental, pensions, solidarity", () => {
  it("private rental: 8.5 % up to 100 000 zł, 12.5 % above", () => {
    expect(fixed(tax({ rental: dec(120000) }).rentalTax)).toBe("11000.00");
    expect(fixed(tax({ rental: dec(36000) }).rentalTax)).toBe("3060.00");
  });

  it("a pension: scale tax and 9 % health", () => {
    const r = tax({ pension: dec(48000) });
    expect(fixed(r.health)).toBe("4320.00");
    expect(fixed(r.scaleTax)).toBe("2160.00"); // 5760 − 3600
  });

  it("the solidarity levy takes 4 % of income above 1 000 000 zł", () => {
    const r = tax({
      business: [
        {
          revenue: dec(1500000),
          form: "linear",
          lumpRate: dec(12),
          zus: "none",
          costShare: ZERO,
          months: 12,
        },
      ],
    });
    // income after the capped health deduction: 1500000 − 14100 = 1485900; (1485900 − 1000000) × 4 %
    expect(fixed(r.solidarity)).toBe("19436.00");
  });
});

describe("rules by year", () => {
  it("uses 2026 for 2026 and stands it in for later years", () => {
    expect(plRulesFor(2026)).toMatchObject({ exact: true });
    expect(plRulesFor(2031)).toMatchObject({ exact: false, rules: { year: 2026 } });
    expect(plRulesFor(2020)).toMatchObject({ exact: false, rules: { year: 2026 } });
  });

  it("cites a source for every rule set", () => {
    expect(PL_2026.sources.length).toBeGreaterThan(5);
    for (const s of PL_2026.sources)
      expect(s.url).toMatch(/^https:\/\/(www\.)?(isap\.sejm|zus|podatki|gov)\.(gov\.)?pl/);
  });
});
