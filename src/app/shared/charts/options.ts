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
  /** A lighter glow in the dark theme, for lines drawn next to a strong one. */
  glow?: boolean;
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
    /** A shaded range behind the first series (the Monte Carlo P10–P90 band). */
    band?: { name: string; low: readonly number[]; high: readonly number[]; color: string };
    /** False hides the legend (the phone's overview names the paths in its chips). */
    legend?: boolean;
  } = {},
): EChartsCoreOption {
  const band = extra.band;
  const legend = extra.legend !== false && (series.length > 1 || !!band);
  const bandSeries = band
    ? [
        {
          type: "line",
          name: "_band-low",
          data: band.low,
          stack: "band",
          showSymbol: false,
          silent: true,
          smooth: 0.25,
          lineStyle: { opacity: 0 },
          z: 0,
        },
        {
          type: "line",
          name: band.name,
          data: band.high.map((v, i) => v - (band.low[i] ?? 0)),
          stack: "band",
          showSymbol: false,
          silent: true,
          smooth: 0.25,
          itemStyle: { color: band.color },
          lineStyle: { opacity: 0 },
          areaStyle: { color: hexAlpha(band.color, palette.dark ? 0.2 : 0.14) },
          z: 0,
        },
      ]
    : [];
  const row = (marker: string, label: string, value: string) =>
    `<div style="display:flex;justify-content:space-between;gap:16px"><span>${marker}${escapeHtml(label)}</span><b>${escapeHtml(value)}</b></div>`;
  return {
    animation: false,
    aria: { enabled: false },
    textStyle: { fontFamily: palette.font, color: palette.ink2 },
    grid: { left: 8, right: 16, top: legend ? 36 : 12, bottom: 8, containLabel: true },
    legend: {
      // One row that pages on a narrow chart, so it never runs into the plot below.
      type: "scroll",
      top: 0,
      left: 0,
      right: 0,
      icon: "roundRect",
      itemWidth: 14,
      itemHeight: 4,
      textStyle: { color: palette.ink2, fontFamily: palette.font },
      pageIconColor: palette.ink2,
      pageIconInactiveColor: palette.line,
      pageTextStyle: { color: palette.ink2 },
      show: legend,
      data: [...series.map((x) => x.name), ...(band ? [band.name] : [])],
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
      ...(band
        ? {
            formatter: (
              items: { dataIndex: number; seriesName: string; marker: string; value: unknown }[],
            ) => {
              const i = items[0]?.dataIndex ?? 0;
              const lines = items
                .filter((it) => !it.seriesName.startsWith("_") && it.seriesName !== band.name)
                .map((it) =>
                  row(
                    it.marker,
                    it.seriesName,
                    typeof it.value === "number" ? format.value(it.value) : "—",
                  ),
                );
              const lo = band.low[i];
              const hi = band.high[i];
              if (lo !== undefined && hi !== undefined) {
                lines.push(row("", band.name, `${format.value(lo)} – ${format.value(hi)}`));
              }
              return [`<b>${escapeHtml(String(categories[i]))}</b>`, ...lines].join("");
            },
          }
        : {}),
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
    series: [
      ...series.map((s, i) => ({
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
          ...(palette.dark && (s.strong || s.glow)
            ? { shadowBlur: s.strong ? 14 : 8, shadowColor: s.color }
            : {}),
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
      ...bandSeries,
    ],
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
  /** A phone: room for shorter labels on the right, a smaller type. */
  compact = false,
  /** The overview's small diagrams: names only (values in the tooltip), the source named on its left. */
  mini = false,
): EChartsCoreOption {
  const labels = new Map(nodes.map((n) => [n.key, n.label]));
  const name = (key: string) => labels.get(key) ?? key;
  const sources = new Set(links.map((l) => l.source));
  const targets = new Set(links.map((l) => l.target));
  // The small diagrams leave just enough room for their longest label on each side.
  const room = (keys: string[]) =>
    Math.max(48, ...keys.map((k) => (labels.get(k) ?? k).length * 7 + 18));
  const leftRoom = room([...sources].filter((k) => !targets.has(k)));
  const rightRoom = room([...targets].filter((k) => !sources.has(k)));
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
        left: mini ? leftRoom : 8,
        right: mini ? rightRoom : compact ? 128 : 160,
        top: 8,
        bottom: 8,
        nodeGap: compact ? 24 : mini ? 14 : 12,
        nodeWidth: mini ? 10 : 12,
        itemStyle: { borderRadius: 3 },
        draggable: false,
        layoutIterations: 32,
        emphasis: { focus: "adjacency" },
        data: nodes.map((n) => ({
          name: n.key,
          itemStyle: {
            color: n.color,
            borderWidth: 0,
            ...(palette.dark ? { shadowBlur: 10, shadowColor: n.color } : {}),
          },
          ...(mini && sources.has(n.key) && !targets.has(n.key)
            ? { label: { position: "left" } }
            : {}),
        })),
        links: links.filter((l) => l.value > 0),
        lineStyle: { color: "gradient", opacity: palette.dark ? 0.42 : 0.3, curveness: 0.5 },
        label: {
          color: palette.ink,
          fontFamily: palette.font,
          ...(compact ? { fontSize: 11, lineHeight: 14 } : mini ? { fontSize: 12 } : {}),
          formatter: (p: { name: string; value: number }) =>
            mini ? name(p.name) : `${name(p.name)}\n${value(p.value)}`,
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

export interface FanBands {
  p10: readonly number[];
  p25: readonly number[];
  p50: readonly number[];
  p75: readonly number[];
  p90: readonly number[];
}

/**
 * A fan chart: the P10–P90 and P25–P75 bands as stacked areas, the median line, the deterministic
 * plan (dashed) and the worst path (dotted). The tooltip shows the real percentile values, not the
 * stacked differences.
 */
export function fanChart(
  palette: ChartPalette,
  categories: readonly (string | number)[],
  bands: FanBands,
  lines: { median: string; plan: string; worst: string; outer: string; inner: string },
  plan: readonly number[],
  worst: readonly number[],
  color: string,
  format: { axis: (v: number) => string; value: (v: number) => string },
): EChartsCoreOption {
  const diff = (a: readonly number[], b: readonly number[]) => a.map((v, i) => v - b[i]!);
  const row = (label: string, v: number | undefined) =>
    `<div style="display:flex;justify-content:space-between;gap:16px"><span>${escapeHtml(label)}</span><b>${
      v === undefined ? "—" : escapeHtml(format.value(v))
    }</b></div>`;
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
      data: [lines.median, lines.outer, lines.inner, lines.plan, lines.worst],
      textStyle: { color: palette.ink2, fontFamily: palette.font },
    },
    tooltip: {
      trigger: "axis",
      backgroundColor: palette.raised,
      borderColor: palette.line,
      textStyle: { color: palette.ink, fontFamily: palette.font },
      formatter: (items: { dataIndex: number }[]) => {
        const i = items[0]?.dataIndex ?? 0;
        return [
          `<b>${escapeHtml(String(categories[i]))}</b>`,
          row("P90", bands.p90[i]),
          row("P75", bands.p75[i]),
          row(lines.median, bands.p50[i]),
          row("P25", bands.p25[i]),
          row("P10", bands.p10[i]),
          row(lines.plan, plan[i]),
          row(lines.worst, worst[i]),
        ].join("");
      },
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
      splitLine: { lineStyle: { color: palette.line, opacity: 0.7 } },
      axisLabel: { color: palette.ink2, formatter: (v: number) => format.axis(v) },
    },
    series: [
      {
        type: "line",
        name: "_p10",
        data: bands.p10,
        stack: "outer",
        lineStyle: { opacity: 0 },
        showSymbol: false,
        silent: true,
        tooltip: { show: false },
      },
      {
        type: "line",
        name: lines.outer,
        data: diff(bands.p90, bands.p10),
        stack: "outer",
        lineStyle: { opacity: 0 },
        showSymbol: false,
        itemStyle: { color },
        areaStyle: { color: hexAlpha(color, palette.dark ? 0.16 : 0.12) },
      },
      {
        type: "line",
        name: "_p25",
        data: bands.p25,
        stack: "inner",
        lineStyle: { opacity: 0 },
        showSymbol: false,
        silent: true,
      },
      {
        type: "line",
        name: lines.inner,
        data: diff(bands.p75, bands.p25),
        stack: "inner",
        lineStyle: { opacity: 0 },
        showSymbol: false,
        itemStyle: { color },
        areaStyle: { color: hexAlpha(color, palette.dark ? 0.26 : 0.2) },
      },
      {
        type: "line",
        name: lines.median,
        data: bands.p50,
        showSymbol: false,
        smooth: 0.25,
        itemStyle: { color },
        lineStyle: {
          width: 3,
          color,
          ...(palette.dark ? { shadowBlur: 14, shadowColor: color } : {}),
        },
      },
      {
        type: "line",
        name: lines.plan,
        data: plan,
        showSymbol: false,
        itemStyle: { color: palette.ink2 },
        lineStyle: { width: 1.5, color: palette.ink2, type: [6, 4] },
      },
      {
        type: "line",
        name: lines.worst,
        data: worst,
        showSymbol: false,
        itemStyle: { color: palette.negative },
        lineStyle: { width: 1.5, color: palette.negative, type: [2, 3] },
      },
    ],
  };
}
