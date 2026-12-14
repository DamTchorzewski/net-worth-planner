import { describe, expect, it } from "vitest";
import { amountForInput, parseAmount } from "./fields";

describe("parseAmount", () => {
  it.each([
    ["1234.56", "1234.56"],
    ["1 234,56", "1234.56"],
    ["1 234,5", "1234.5"],
    ["12 000", "12000"],
    ["0,07", "0.07"],
    ["007", "7"],
    ["-15,5", "-15.5"],
    [" 42 ", "42"],
  ])("reads %j as %s", (typed, expected) => {
    expect(parseAmount(typed)).toBe(expected);
  });

  it.each(["", "abc", "1,2,3", "1.2.3", "12zł", "1e5", ","])("rejects %j", (typed) => {
    expect(parseAmount(typed)).toBeNull();
  });
});

describe("amountForInput", () => {
  it("writes a decimal comma in Polish and a dot in English", () => {
    expect(amountForInput("1234.5", "pl")).toBe("1234,5");
    expect(amountForInput("1234.5", "en")).toBe("1234.5");
    expect(amountForInput(undefined, "pl")).toBe("");
  });
});
