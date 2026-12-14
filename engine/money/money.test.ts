import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { Money } from "./money";

const pln = (v: string) => Money.of(v, "PLN");

describe("Money", () => {
  it("adds decimals exactly where floats drift", () => {
    expect(0.1 + 0.2).not.toBe(0.3);
    expect(pln("0.1").add(pln("0.2")).equals(pln("0.3"))).toBe(true);
  });

  it("rounds half-up to the grosz, away from zero for negatives", () => {
    expect(pln("2.345").round().toFixed()).toBe("2.35");
    expect(pln("2.344999").round().toFixed()).toBe("2.34");
    expect(pln("-2.345").round().toFixed()).toBe("-2.35");
    expect(Money.of("1.5", "JPY").round().toFixed()).toBe("2");
  });

  it("refuses to mix currencies", () => {
    expect(() => pln("1").add(Money.of("1", "EUR"))).toThrow(/convert first/);
  });

  it("rejects text that is not a number", () => {
    expect(() => pln("12,50")).toThrow(/Not a decimal/);
    expect(() => pln("abc")).toThrow();
    expect(() => Money.of("1", "XYZ" as never)).toThrow(/Unknown currency/);
  });

  it("survives a JSON round trip without losing a digit", () => {
    const m = pln("123456789012345.6789");
    expect(Money.fromJSON(JSON.parse(JSON.stringify(m))).equals(m)).toBe(true);
  });

  it("allocates 100.00 into 3 parts that add up exactly", () => {
    const parts = pln("100").allocate(3);
    expect(parts.map((p) => p.toFixed())).toEqual(["33.34", "33.33", "33.33"]);
  });

  it("allocation always adds up to the rounded total (property)", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -10_000_000_00, max: 10_000_000_00 }),
        fc.integer({ min: 1, max: 360 }),
        (grosze, parts) => {
          const total = Money.of((grosze / 100).toFixed(2), "PLN");
          const sum = Money.sum(total.allocate(parts), "PLN");
          return sum.equals(total);
        },
      ),
    );
  });

  it("addition is associative and commutative (property)", () => {
    const amount = fc
      .tuple(fc.integer({ min: -1e12, max: 1e12 }), fc.integer({ min: 0, max: 99 }))
      .map(([a, b]) => pln(`${a}.${String(b).padStart(2, "0")}`));
    fc.assert(
      fc.property(amount, amount, amount, (a, b, c) => {
        return (
          a
            .add(b)
            .add(c)
            .equals(a.add(b.add(c))) && a.add(b).equals(b.add(a))
        );
      }),
    );
  });
});
