import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sampleHousehold } from "../model/sample";
import { DecryptError, decryptPlan, encryptPlan, isEncrypted } from "./encrypted-file";
import { type PlanFileError, planFromJson, planToJson } from "./plan-file";
import { planFromFragment, shareFragment } from "./share-link";
import {
  categorize,
  decodeStatement,
  isOfx,
  parseCsv,
  parseStatementAmount,
  parseStatementDate,
  statementFromCsv,
  statementFromOfx,
  summarizeStatement,
} from "./statement";

const household = sampleHousehold("2026-12-15");
const fixture = (name: string) =>
  new Uint8Array(readFileSync(new URL(`fixtures/${name}`, import.meta.url)));
/** Cheap Argon2id settings: the format and the round trip are under test, not the cost. */
const FAST = { memory: 1024, iterations: 1, parallelism: 1 };

describe("plan file", () => {
  it("round-trips the household exactly", () => {
    expect(planFromJson(planToJson(household))).toEqual(household);
  });

  it("accepts a bare household and says what is wrong with other files", () => {
    expect(planFromJson(JSON.stringify(household)).id).toBe(household.id);
    const reason = (text: string) => {
      try {
        planFromJson(text);
        return "ok";
      } catch (e) {
        return (e as PlanFileError).reason;
      }
    };
    expect(reason("{nope")).toBe("not-json");
    expect(reason('{"hello":1}')).toBe("not-a-plan");
    expect(
      reason(
        JSON.stringify({ format: "wealthlab-plan", household: { ...household, version: 99 } }),
      ),
    ).toBe("newer");
    expect(
      reason(
        JSON.stringify({ format: "wealthlab-plan", household: { ...household, accounts: 3 } }),
      ),
    ).toBe("invalid");
  });
});

describe("encrypted backup", () => {
  it("round-trips with the right password and leaks no plaintext", async () => {
    const text = await encryptPlan(household, "correct horse battery", FAST);
    expect(isEncrypted(text)).toBe(true);
    expect(text).not.toContain("Anna");
    expect(JSON.parse(text).kdf).toMatchObject({ name: "argon2id", memory: 1024 });
    expect(await decryptPlan(text, "correct horse battery")).toEqual(household);
  });

  it("rejects a wrong password, a changed file and a short password", async () => {
    const text = await encryptPlan(household, "correct horse battery", FAST);
    await expect(decryptPlan(text, "wrong horse battery")).rejects.toThrow(DecryptError);
    const file = JSON.parse(text);
    file.data = file.data.slice(0, -4) + (file.data.endsWith("AAAA") ? "BBBB" : "AAAA");
    await expect(decryptPlan(JSON.stringify(file), "correct horse battery")).rejects.toMatchObject({
      reason: "wrong-password",
    });
    await expect(decryptPlan(planToJson(household), "x")).rejects.toMatchObject({
      reason: "not-encrypted",
    });
    await expect(encryptPlan(household, "short")).rejects.toThrow(RangeError);
  });

  it("uses a fresh salt and nonce every time", async () => {
    const a = JSON.parse(await encryptPlan(household, "correct horse battery", FAST));
    const b = JSON.parse(await encryptPlan(household, "correct horse battery", FAST));
    expect(a.kdf.salt).not.toBe(b.kdf.salt);
    expect(a.cipher.iv).not.toBe(b.cipher.iv);
  });
});

describe("share link", () => {
  it("round-trips the plan without its history and stays short", async () => {
    const withHistory = {
      ...household,
      snapshots: [
        {
          date: "2026-01-01",
          currency: "PLN" as const,
          assets: "1",
          liabilities: "0",
          netWorth: "1",
        },
      ],
    };
    const fragment = await shareFragment(withHistory);
    expect(fragment).toMatch(/^plan=[A-Za-z0-9_-]+$/);
    expect(fragment.length).toBeLessThan(6000);
    const back = await planFromFragment(`#${fragment}`);
    expect(back).toEqual({ ...withHistory, snapshots: [] });
    expect(await planFromFragment("#other=1")).toBeNull();
  });
});

describe("bank statements", () => {
  it("parses amounts and dates the way Polish banks write them", () => {
    expect(parseStatementAmount("-1 234,56 PLN")).toBe(-1234.56);
    expect(parseStatementAmount("1.234,56")).toBe(1234.56);
    expect(parseStatementAmount("-1,234.56")).toBe(-1234.56);
    expect(parseStatementAmount("−45,9")).toBe(-45.9);
    expect(parseStatementAmount("12,500")).toBe(12500);
    expect(parseStatementAmount("abc")).toBeNaN();
    expect(parseStatementDate("03.11.2026")).toBe("2026-11-03");
    expect(parseStatementDate("2026-11-03 12:33:01")).toBe("2026-11-03");
    expect(parseStatementDate("20261103120000[+1:CET]")).toBe("2026-11-03");
    expect(parseStatementDate("31.13.2026")).toBeNull();
  });

  it("reads quoted CSV fields with delimiters, doubled quotes and newlines", () => {
    expect(parseCsv('a;"b;c";"say ""hi"""\n1;"x\ny";3')).toEqual([
      ["a", "b;c", 'say "hi"'],
      ["1", "x\ny", "3"],
    ]);
  });

  it("reads a PKO-style CSV in UTF-8", () => {
    const text = decodeStatement(fixture("pko.csv"));
    const s = statementFromCsv(text);
    expect(s.transactions).toHaveLength(7);
    expect(s.transactions[6]).toEqual({
      date: "2026-11-04",
      amount: -1034.56,
      description: 'Opis: Lidl Sp. z o.o. "Kraków", ul. Długa',
      currency: "PLN",
    });
  });

  it("reads an mBank-style CSV in Windows-1250 with a preamble and a footer", () => {
    const text = decodeStatement(fixture("mbank-1250.csv"));
    expect(text).toContain("ŻABKA");
    const s = statementFromCsv(text);
    expect(s.columns).toMatchObject({ header: 3, date: 0, amount: 4, description: 1 });
    expect(s.transactions.map((t) => t.amount)).toEqual([-23.5, -89, 9000]);
    expect(s.skipped).toBe(1);
  });

  it("reads OFX transactions", () => {
    const text = decodeStatement(fixture("statement.ofx"));
    expect(isOfx(text)).toBe(true);
    const s = statementFromOfx(text);
    expect(s.transactions).toEqual([
      {
        date: "2026-10-03",
        amount: -120.5,
        description: "PZU SA · Polisa OC & AC",
        currency: "PLN",
      },
      { date: "2026-10-10", amount: 4000, description: "Wynagrodzenie", currency: "PLN" },
    ]);
  });

  it("sorts spending into categories and averages it per month", () => {
    expect(categorize("BIEDRONKA 1234")).toBe("living");
    expect(categorize("Tytuł: CZYNSZ")).toBe("housing");
    expect(categorize("ORLEN STACJA")).toBe("transport");
    expect(categorize("UBER EATS")).toBe("leisure");
    expect(categorize("Przelew do Jana")).toBe("other");
    const s = summarizeStatement(
      statementFromCsv(decodeStatement(fixture("pko.csv"))).transactions,
    )!;
    expect(s.from).toBe("2026-10-01");
    expect(s.to).toBe("2026-11-04");
    expect(s.months).toBeCloseTo(35 / 30.44, 2);
    expect(s.currency).toBe("PLN");
    expect(s.incomeMonthly).toBeCloseTo(25000 / (35 / 30.44), 1);
    expect(s.expenses[0]!.category).toBe("living");
    expect(s.expenses.find((e) => e.category === "living")!.count).toBe(2);
  });
});
