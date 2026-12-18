import { describe, expect, it } from "vitest";
import type { ChartPalette } from "../../shared/charts/chart-theme";
import { type MultiversePath, multiverseChart } from "./multiverse-chart";

const palette = {
  dark: true,
  ink: "#eeeeee",
  ink2: "#999999",
  line: "#333333",
  surface: "#111111",
  raised: "#222222",
  accent: "#aa88ff",
  font: "sans-serif",
  scenarios: ["#4c8dff", "#d16bff", "#a6e35a", "#ff7a6b"],
} as ChartPalette;

const years = [2026, 2027, 2028, 2029];
const path = (slot: number, selected: boolean, band = true): MultiversePath => ({
  name: `Path ${slot}`,
  color: palette.scenarios[slot]!,
  slot,
  selected,
  data: years.map((_, i) => 100 + i * 10 * (slot + 1)),
  band: band ? { low: [90, 100, 110, 120], high: [110, 130, 150, 170] } : null,
});
const format = { axis: String, compact: (v: number) => `${v}` };

interface Series {
  name: string;
  markPoint?: { data: { name: string }[] };
  markArea?: unknown;
  data: unknown[];
}

describe("multiverseChart", () => {
  const option = multiverseChart(
    palette,
    years,
    [path(0, false), path(1, true), path(2, false, false)],
    format,
    { pins: [{ x: 2027, label: "Buy a house" }], focus: 2028 },
  ) as { series: Series[]; legend: { data: string[]; show: boolean } };
  const lines = option.series.filter((s) => !s.name.startsWith("_"));

  it("draws a line per path and a band for each path that has one", () => {
    expect(lines.map((s) => s.name)).toEqual(["Path 0", "Path 2", "Path 1"]);
    expect(option.series.filter((s) => s.name.startsWith("_"))).toHaveLength(4);
    expect(option.legend.data).toEqual(["Path 0", "Path 1", "Path 2"]);
    expect(option.legend.show).toBe(true);
  });

  it("puts the pins and the focus column on the highlighted path", () => {
    const selected = lines.at(-1)!;
    expect(selected.markPoint?.data.map((d) => d.name)).toEqual(["Buy a house"]);
    expect(selected.markArea).toBeDefined();
    expect(lines[0]!.markPoint).toBeUndefined();
  });

  it("marks the last point of each line with its slot's shape", () => {
    const last = lines[0]!.data.at(-1) as { symbol: string };
    expect(last.symbol).toBe("circle");
    expect((lines[2]!.data.at(-1) as { symbol: string }).symbol).toBe("diamond");
  });

  it("drops the legend on a phone", () => {
    const phone = multiverseChart(palette, years, [path(0, true)], format, { compact: true }) as {
      legend: { show: boolean };
    };
    expect(phone.legend.show).toBe(false);
  });
});
