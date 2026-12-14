import { describe, expect, it } from "vitest";
import { addMonths, daysBetween, parseIsoDate } from "./dates";

describe("dates", () => {
  it("adds months and clips to the end of the month", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonths("2026-02-28", 1, 31)).toBe("2026-03-31");
    expect(addMonths("2026-12-15", 1)).toBe("2027-01-15");
    expect(addMonths("2026-12-15", -12)).toBe("2025-12-15");
  });

  it("counts days across years", () => {
    expect(daysBetween("2026-12-15", "2027-01-15")).toBe(31);
    expect(daysBetween("2028-02-01", "2028-03-01")).toBe(29);
  });

  it("rejects impossible dates", () => {
    expect(() => parseIsoDate("2026-02-30")).toThrow();
    expect(() => parseIsoDate("15.12.2026")).toThrow();
  });
});
