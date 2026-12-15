import type { EChartsCoreOption } from "echarts/core";
import { type ChartPalette, SCENARIO_DASH, SCENARIO_SYMBOL } from "./chart-theme";

/** One line or area on a time axis of years or dates. */
export interface LineSeries {
  name: string;
  data: (number | null)[];
  color: string;
  area?: boolean;
  dashed?: boolean;
  /** Draw it thicker, with a soft glow in the dark theme: the series the chart is about. */
  strong?: boolean;
  /** The scenario slot (0–3): its line style and marker shape, so colour is never the only signal. */
  slot?: number;
  /** Recede behind the selected series. */
  muted?: boolean;
}

/** A milestone pinned on the first series: a plan event or a goal reached. */
export interface ChartPin {
  /** The category (year) it sits on. */
  x: string | number;
  label: string;
}

/**
 * The common look of WealthLab's line charts: ink axes, hairline grid, the display face for nothing
 * (charts stay in the text face), no animation, a tooltip that names every series with its value.
 */
export function lineChart(
  palette: ChartPalette,
  categories: readonly (string | number)[],
  series: readonly LineSeries[],
  format: { axis: (v: number) => string; value: (v: number) => string },
  extra: {
    markLine?: { value: number; label: string; color: string };
    pins?: readonly ChartPin[];
  } = {},
): EChartsCoreOption {
  return {
    animation: false,
    aria: { enabled: false },
    textStyle: { fontFamily: palette.font, color: palette.ink2 },
    grid: { left: 8, right: 16, top: 36, bottom: 8, containLabel: true },
    legend: {
      top: 0,
      left: 0,
      icon: "roundRect",
      itemWidth: 14,
      itemHeight: 4,
      textStyle: { color: palette.ink2, fontFamily: palette.font },
      show: series.length > 1,
    },
    tooltip: {
      trigger: "axis",
      backgroundColor: palette.raised,
      borderColor: palette.line,
      textStyle: { color: palette.ink, fontFamily: palette.font },
      axisPointer: {
        type: "line",
        lineStyle: { color: palette.ink2, width: 1, type: [3, 3] },
      },
      valueFormatter: (v: unknown) => (typeof v === "number" ? format.value(v) : "—"),
    },
    xAxis: {
      type: "category",
      data: categories,
      boundaryGap: false,
      axisLine: { lineStyle: { color: palette.line } },
      axisTick: { show: false },
      axisLabel: { color: palette.ink2, hideOverlap: true },
    },
    yAxis: {
      type: "value",
      splitLine: { lineStyle: { color: palette.line, type: "solid", opacity: 0.7 } },
      axisLabel: { color: palette.ink2, formatter: (v: number) => format.axis(v) },
    },
    series: series.map((s, i) => ({
      type: "line",
      name: s.name,
      data: s.data,
      showSymbol: false,
      symbol: SCENARIO_SYMBOL[s.slot ?? 0],
      symbolSize: 7,
      smooth: 0.25,
      connectNulls: false,
      lineStyle: {
        width: s.strong ? 3 : 2,
        color: s.color,
        type: s.dashed ? [6, 4] : SCENARIO_DASH[s.slot ?? 0],
        opacity: s.muted ? 0.6 : 1,
        ...(s.strong && palette.dark ? { shadowBlur: 14, shadowColor: s.color } : {}),
      },
      itemStyle: { color: s.color, borderColor: palette.surface, borderWidth: 1.5 },
      areaStyle: s.area
        ? {
            color: {
              type: "linear",
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: hexAlpha(s.color, palette.dark ? 0.32 : 0.18) },
                { offset: 1, color: hexAlpha(s.color, 0) },
              ],
            },
          }
        : undefined,
      emphasis: { focus: "series" },
      z: series.length - i,
      ...(i === 0 && extra.markLine
        ? {
            markLine: {
              silent: true,
              symbol: "none",
              lineStyle: { color: extra.markLine.color, type: [4, 4], width: 1.5 },
              label: {
                formatter: extra.markLine.label,
                position: "insideEndTop",
                color: extra.markLine.color,
                fontFamily: palette.font,
              },
              data: [{ yAxis: extra.markLine.value }],
            },
          }
        : {}),
      ...(i === 0 && extra.pins?.length
        ? {
            markPoint: {
              symbol: "pin",
              symbolSize: 34,
              itemStyle: { color: s.color, borderColor: palette.surface, borderWidth: 1.5 },
              label: { show: false },
              emphasis: { label: { show: false } },
              tooltip: {
                show: true,
                trigger: "item",
                formatter: (m: { name: string; data: { coord: [number, number] } }) =>
                  `${escapeHtml(m.name)} (${categories[m.data.coord[0]]})`,
              },
              data: extra.pins
                .map((pin) => {
                  const idx = categories.findIndex((c) => String(c) === String(pin.x));
                  const y = idx >= 0 ? s.data[idx] : null;
                  return idx >= 0 && y != null
                    ? { name: pin.label, coord: [idx, y], value: pin.label }
                    : null;
                })
                .filter((d) => d !== null),
            },
          }
        : {}),
    })),
  };
}

export interface SankeyNode {
  /** A unique key; the visible text is `label`. */
  key: string;
  label: string;
  color: string;
}

export interface SankeyLink {
  source: string;
  target: string;
  value: number;
}

/** A money-flow diagram: incomes on the left, where they go on the right. */
export function sankeyChart(
  palette: ChartPalette,
  nodes: readonly SankeyNode[],
  links: readonly SankeyLink[],
  value: (v: number) => string,
): EChartsCoreOption {
  const labels = new Map(nodes.map((n) => [n.key, n.label]));
  const name = (key: string) => labels.get(key) ?? key;
  // The tooltip is HTML and labels are the person's own text (or an imported plan's): escape them.
  const html = (key: string) => escapeHtml(name(key));
  return {
    animation: false,
    aria: { enabled: false },
    textStyle: { fontFamily: palette.font, color: palette.ink },
    tooltip: {
      trigger: "item",
      backgroundColor: palette.raised,
      borderColor: palette.line,
      textStyle: { color: palette.ink, fontFamily: palette.font },
      formatter: (p: {
        dataType: string;
        data: { source?: string; target?: string; name?: string; value?: number };
        value: number;
      }) =>
        p.dataType === "edge"
          ? `${html(p.data.source!)} → ${html(p.data.target!)}: ${value(p.value)}`
          : `${html(p.data.name!)}: ${value(p.value)}`,
    },
    series: [
      {
        type: "sankey",
        left: 8,
        right: 160,
        top: 8,
        bottom: 8,
        nodeGap: 12,
        nodeWidth: 12,
        itemStyle: { borderRadius: 3 },
        draggable: false,
        layoutIterations: 32,
        emphasis: { focus: "adjacency" },
        data: nodes.map((n) => ({ name: n.key, itemStyle: { color: n.color, borderWidth: 0 } })),
        links: links.filter((l) => l.value > 0),
        lineStyle: { color: "gradient", opacity: palette.dark ? 0.42 : 0.3, curveness: 0.5 },
        label: {
          color: palette.ink,
          fontFamily: palette.font,
          formatter: (p: { name: string; value: number }) => `${name(p.name)}\n${value(p.value)}`,
        },
      },
    ],
  };
}

/** `#rrggbb` with an alpha channel, for gradients ECharts can parse. */
export function hexAlpha(hex: string, alpha: number): string {
  const a = Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, "0");
  return `${hex.slice(0, 7)}${a}`;
}

/** Text for an HTML tooltip. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
