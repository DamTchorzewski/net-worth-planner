import { describe, expect, it } from "vitest";
import { parseNbpAnswer } from "./nbp";

describe("parseNbpAnswer", () => {
  it("reads the last mid rate of an NBP table A answer", () => {
    const body = {
      table: "A",
      currency: "dolar amerykański",
      code: "USD",
      rates: [{ no: "242/A/NBP/2026", effectiveDate: "2026-12-14", mid: 3.6512 }],
    };
    expect(parseNbpAnswer("USD", body)).toEqual({
      date: "2026-12-14",
      base: "USD",
      quote: "PLN",
      rate: "3.6512",
      source: "nbp",
    });
  });

  it.each([
    null,
    "text",
    { rates: [] },
    { rates: [{ effectiveDate: "14.12.2026", mid: 3.6 }] },
    { rates: [{ effectiveDate: "2026-12-14", mid: "3.6" }] },
    { rates: [{ effectiveDate: "2026-12-14", mid: -1 }] },
  ])("returns null for an unexpected answer %#", (body) => {
    expect(parseNbpAnswer("EUR", body)).toBeNull();
  });
});
