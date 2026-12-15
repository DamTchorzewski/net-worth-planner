import type { EChartsCoreOption } from "echarts/core";
import type { ChartPalette } from "./chart-theme";

/** One line or area on a time axis of years or dates. */
export interface LineSeries {
  name: string;
  data: (number | null)[];
  color: string;
  area?: boolean;
  dashed?: boolean;
  /** Draw it thicker: the series the chart is about. */
  strong?: boolean;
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
  extra: { markLine?: { value: number; label: string; color: string } } = {},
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
      backgroundColor: palette.surface,
      borderColor: palette.line,
      textStyle: { color: palette.ink, fontFamily: palette.font },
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
      splitLine: { lineStyle: { color: palette.line, type: [2, 4] } },
      axisLabel: { color: palette.ink2, formatter: (v: number) => format.axis(v) },
    },
    series: series.map((s, i) => ({
      type: "line",
      name: s.name,
      data: s.data,
      showSymbol: false,
      symbol: "circle",
      symbolSize: 6,
      connectNulls: false,
      lineStyle: { width: s.strong ? 3 : 2, color: s.color, type: s.dashed ? [6, 4] : "solid" },
      itemStyle: { color: s.color },
      areaStyle: s.area ? { color: s.color, opacity: 0.12 } : undefined,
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
      backgroundColor: palette.surface,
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
        nodeGap: 10,
        nodeWidth: 14,
        draggable: false,
        layoutIterations: 32,
        emphasis: { focus: "adjacency" },
        data: nodes.map((n) => ({ name: n.key, itemStyle: { color: n.color, borderWidth: 0 } })),
        links: links.filter((l) => l.value > 0),
        lineStyle: { color: "gradient", opacity: 0.28, curveness: 0.5 },
        label: {
          color: palette.ink,
          fontFamily: palette.font,
          formatter: (p: { name: string; value: number }) => `${name(p.name)}\n${value(p.value)}`,
        },
      },
    ],
  };
}

/** Text for an HTML tooltip. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
