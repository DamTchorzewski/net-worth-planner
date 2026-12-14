import { describe, expect, it } from "vitest";
import { FxTable, manualRate } from "./fx";
import { Money } from "./money";

// NBP table A mid rates (https://api.nbp.pl): EUR 4.2185 and USD 3.6467 on 2026-12-01 are
// illustrative values entered by hand, the way a user would type them.
const table = new FxTable([
  manualRate("2026-12-01", "EUR", "PLN", "4.2185"),
  manualRate("2026-12-08", "EUR", "PLN", "4.2301"),
  manualRate("2026-12-01", "USD", "PLN", "3.6467"),
]);

describe("FxTable", () => {
  it("uses the latest rate on or before the date", () => {
    expect(table.rate("EUR", "PLN", "2026-12-05")?.toString()).toBe("4.2185");
    expect(table.rate("EUR", "PLN", "2026-12-08")?.toString()).toBe("4.2301");
    expect(table.rate("EUR", "PLN", "2027-01-01")?.toString()).toBe("4.2301");
    expect(table.rate("EUR", "PLN", "2026-11-30")).toBeUndefined();
  });

  it("converts 1000 EUR to PLN exactly", () => {
    expect(table.convert(Money.of("1000", "EUR"), "PLN", "2026-12-02").toFixed()).toBe("4218.50");
  });

  it("inverts a pair", () => {
    const pln = Money.of("4218.50", "PLN");
    expect(table.convert(pln, "EUR", "2026-12-02").round().toFixed()).toBe("1000.00");
  });

  it("crosses through a common currency", () => {
    const eurUsd = table.rate("EUR", "USD", "2026-12-02")!;
    expect(eurUsd.toDecimalPlaces(6).toString()).toBe("1.156799");
  });

  it("fails loudly when no rate exists", () => {
    expect(() => table.convert(Money.of("1", "CHF"), "PLN", "2026-12-02")).toThrow(/No CHF\/PLN/);
  });

  it("rejects bad input", () => {
    expect(() => new FxTable([manualRate("2026-13", "EUR", "PLN", "4")])).toThrow(/ISO date/);
    expect(() => new FxTable([manualRate("2026-12-01", "EUR", "PLN", "0")])).toThrow(/positive/);
  });
});
