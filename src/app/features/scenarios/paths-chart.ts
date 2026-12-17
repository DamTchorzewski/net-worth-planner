import type { EChartsCoreOption } from "echarts/core";
import type { PlanPath } from "../../core/state/plan.store";
import type { ChartPalette } from "../../shared/charts/chart-theme";
import { type ChartPin, type LineSeries, lineChart } from "../../shared/charts/options";

/**
 * Every path's net worth on one timeline: the selected path is drawn first, thick, with its area and
 * the pins; the others stay in full colour with a lighter glow, thinner. Each keeps its slot's colour, line style and marker.
 */
export function pathsChart(
  paths: readonly PlanPath[],
  selectedId: string,
  palette: ChartPalette,
  label: (p: PlanPath) => string,
  format: { axis: (v: number) => string; value: (v: number) => string },
  extra: {
    pins?: readonly ChartPin[];
    markLine?: { value: number; label: string };
    band?: { name: string; low: readonly number[]; high: readonly number[] };
    /** Net worth in today's money instead of nominal. */
    real?: boolean;
    legend?: boolean;
  } = {},
): EChartsCoreOption {
  const base = paths[0];
  if (!base) return {};
  const ordered = [...paths].sort(
    (a, b) => Number(b.id === selectedId) - Number(a.id === selectedId),
  );
  const series: LineSeries[] = ordered.map((p) => ({
    name: label(p),
    data: base.projection.years.map((_, i) => {
      const y = p.projection.years[i];
      return y ? (extra.real ? y.netWorthReal : y.netWorth).toNumber() : null;
    }),
    color: palette.scenarios[p.slot] ?? palette.accent,
    slot: p.slot,
    strong: p.id === selectedId,
    area: p.id === selectedId,
    glow: p.id !== selectedId,
  }));
  return lineChart(
    palette,
    base.projection.years.map((y) => y.year),
    series,
    format,
    {
      pins: extra.pins,
      ...(extra.legend === false ? { legend: false } : {}),
      ...(extra.markLine ? { markLine: { ...extra.markLine, color: palette.ink2 } } : {}),
      ...(extra.band ? { band: { ...extra.band, color: series[0]?.color ?? palette.accent } } : {}),
    },
  );
}

/** "Path A", "Path B"… for slot 1, 2…; the baseline has its own name. */
export function slotLetter(slot: number): string {
  return String.fromCharCode(64 + slot);
}
