import type { EChartsCoreOption } from "echarts/core";
import { type ChartPalette, SCENARIO_SYMBOL } from "../../shared/charts/chart-theme";
import { type ChartPin, escapeHtml, hexAlpha } from "../../shared/charts/options";

/** One path on the overview's chart: its line, its own P10–P90 range, its marker at the end. */
export interface MultiversePath {
  name: string;
  color: string;
  /** The scenario slot (0–3): the end marker's shape, so colour is never the only signal. */
  slot: number;
  selected: boolean;
  data: readonly (number | null)[];
  band: { low: readonly number[]; high: readonly number[] } | null;
}

export interface MultiverseFormat {
  axis: (v: number) => string;
  /** The short value in the year card ("PLN 1.2m"). */
  compact: (v: number) => string;
}

/**
 * The overview's projection, as in the concept: a line per path in its own colour with a soft glowing
 * P10–P90 band, the legend as a box inside the plot, a gridline per year, the year card listing every
 * path (on hover, and at the focus year by default; the chart component shows it), the plan's events
 * as labelled pins on the highlighted path, and the goal as a dashed line.
 */
/** The phone's y-axis label strip, in px: "PLN 120m" at 10 px fits. */
const AXIS_ROOM = 54;

export function multiverseChart(
  palette: ChartPalette,
  years: readonly number[],
  paths: readonly MultiversePath[],
  format: MultiverseFormat,
  extra: {
    pins?: readonly ChartPin[];
    markLine?: { value: number; label: string } | null;
    /** The year whose column is lit and whose card shows when nobody points at the chart. */
    focus?: number | null;
    /** A phone: no legend box (the chips name the paths), smaller type. */
    compact?: boolean;
  } = {},
): EChartsCoreOption {
  const compact = extra.compact ?? false;
  const categories = years.map(String);
  const focusIndex = extra.focus != null ? categories.indexOf(String(extra.focus)) : -1;
  // The highlighted path is drawn last, on top; its band first, under the others'.
  const ordered = [...paths].sort((a, b) => Number(a.selected) - Number(b.selected));
  const selected = paths.find((p) => p.selected) ?? paths[0];
  const last = (data: readonly (number | null)[]) => {
    for (let i = data.length - 1; i >= 0; i--) if (data[i] != null) return i;
    return -1;
  };

  const bands = ordered.flatMap((p, i) =>
    p.band
      ? [
          {
            type: "line",
            name: `_low-${i}`,
            data: p.band.low,
            stack: `band-${i}`,
            showSymbol: false,
            silent: true,
            smooth: 0.3,
            lineStyle: { opacity: 0 },
            tooltip: { show: false },
            z: 1,
          },
          {
            type: "line",
            name: `_high-${i}`,
            data: p.band.high.map((v, j) => v - (p.band!.low[j] ?? 0)),
            stack: `band-${i}`,
            showSymbol: false,
            silent: true,
            smooth: 0.3,
            lineStyle: {
              width: 1,
              color: hexAlpha(p.color, palette.dark ? 0.35 : 0.3),
            },
            areaStyle: {
              color: hexAlpha(
                p.color,
                palette.dark ? (p.selected ? 0.2 : 0.13) : p.selected ? 0.16 : 0.1,
              ),
              ...(palette.dark ? { shadowBlur: 18, shadowColor: hexAlpha(p.color, 0.35) } : {}),
            },
            tooltip: { show: false },
            z: 1,
          },
        ]
      : [],
  );

  const lines = ordered.map((p) => {
    const end = last(p.data);
    return {
      type: "line",
      name: p.name,
      data: p.data.map((v, j) =>
        j === end && v != null
          ? {
              value: v,
              symbol: SCENARIO_SYMBOL[p.slot] ?? "circle",
              symbolSize: compact ? 9 : 11,
              itemStyle: {
                color: p.color,
                borderColor: palette.surface,
                borderWidth: 2,
                ...(palette.dark ? { shadowBlur: 12, shadowColor: p.color } : {}),
              },
            }
          : v,
      ),
      symbol: "none",
      showSymbol: true,
      smooth: 0.3,
      connectNulls: false,
      lineStyle: {
        width: p.selected ? 3.5 : 2.5,
        color: p.color,
        ...(palette.dark ? { shadowBlur: p.selected ? 16 : 10, shadowColor: p.color } : {}),
      },
      itemStyle: { color: p.color },
      emphasis: { disabled: true },
      z: p.selected ? 4 : 3,
      ...(p === selected ? marks(p) : {}),
    };
  });

  function marks(p: MultiversePath) {
    const pins = (extra.pins ?? [])
      .map((pin, n) => {
        const idx = categories.indexOf(String(pin.x));
        const y = idx >= 0 ? p.data[idx] : null;
        if (idx < 0 || y == null) return null;
        return {
          name: pin.label,
          coord: [idx, y],
          value: pin.label,
          // Alternate above and below the line, so neighbouring labels keep apart.
          label: {
            position: n % 2 === 0 ? "top" : "bottom",
            // On a phone the plot is narrow: labels near an edge grow inwards, clear of the axes.
            ...(compact && idx < categories.length / 3
              ? { align: "left", offset: [-12, 0] }
              : compact && idx > (categories.length * 2) / 3
                ? { align: "right", offset: [12, 0] }
                : {}),
          },
        };
      })
      .filter((d) => d !== null);
    return {
      ...(pins.length
        ? {
            markPoint: {
              symbol: "pin",
              symbolSize: compact ? 22 : 28,
              symbolOffset: [0, "-40%"],
              itemStyle: { color: p.color, borderColor: palette.surface, borderWidth: 1.5 },
              label: {
                show: true,
                formatter: (m: { name: string; data: { coord: [number, number] } }) =>
                  `${m.name} (${categories[m.data.coord[0]]})`,
                color: palette.ink,
                fontFamily: palette.font,
                fontSize: compact ? 10 : 12,
                backgroundColor: palette.raised,
                borderColor: palette.line,
                borderWidth: 1,
                borderRadius: 6,
                padding: compact ? [3, 6] : [5, 9],
                distance: compact ? 14 : 20,
              },
              emphasis: { disabled: true },
              tooltip: { show: false },
              data: pins,
            },
          }
        : {}),
      ...(extra.markLine
        ? {
            markLine: {
              silent: true,
              symbol: "none",
              lineStyle: { color: palette.ink2, type: [4, 4], width: 1.25 },
              label: {
                // A phone names the goal in its pin; the line stays unlabelled there.
                show: !compact,
                formatter: extra.markLine.label,
                position: "insideEndTop",
                color: palette.ink2,
                fontFamily: palette.font,
                fontSize: compact ? 10 : 12,
              },
              data: [{ yAxis: extra.markLine.value }],
            },
          }
        : {}),
      ...(focusIndex >= 0
        ? {
            markArea: {
              silent: true,
              itemStyle: { color: hexAlpha(palette.ink2, palette.dark ? 0.1 : 0.08) },
              data: [
                [
                  { xAxis: categories[Math.max(0, focusIndex - 1)] },
                  { xAxis: categories[Math.min(categories.length - 1, focusIndex + 1)] },
                ],
              ],
            },
          }
        : {}),
    };
  }

  // The legend box: 22 px from the top, a 20 px row per path, 10 px between rows, 10 px padding.
  const legendBottom = 22 + paths.length * 20 + (paths.length - 1) * 10 + 20;
  const dot = (color: string) =>
    `<span style="display:inline-block;width:9px;height:9px;border-radius:9px;margin-right:8px;background:${color}"></span>`;

  return {
    animation: false,
    aria: { enabled: false },
    textStyle: { fontFamily: palette.font, color: palette.ink2 },
    // A phone gives the y-axis labels a fixed strip, so the year card can start right of it.
    grid: compact
      ? { left: AXIS_ROOM, right: 12, top: 16, bottom: 24, containLabel: false }
      : { left: 8, right: 20, top: 16, bottom: 8, containLabel: true },
    legend: {
      show: !compact,
      orient: "vertical",
      top: 22,
      left: 76,
      icon: "circle",
      itemWidth: 10,
      itemHeight: 10,
      itemGap: 10,
      padding: [10, 14],
      backgroundColor: hexAlpha(palette.raised, 0.92),
      borderColor: palette.line,
      borderWidth: 1,
      borderRadius: 8,
      textStyle: { color: palette.ink, fontFamily: palette.font, fontSize: 13 },
      selectedMode: false,
      data: paths.map((p) => p.name),
    },
    tooltip: {
      trigger: "axis",
      // Stays where it was last put: at the focus year until someone points at another.
      alwaysShowContent: true,
      confine: true,
      backgroundColor: hexAlpha(palette.raised, 0.96),
      borderColor: palette.line,
      padding: compact ? [8, 10] : [10, 14],
      textStyle: { color: palette.ink, fontFamily: palette.font, fontSize: compact ? 11 : 13 },
      extraCssText: "border-radius:8px;box-shadow:0 12px 32px -12px rgba(0,0,0,.45)",
      axisPointer: {
        type: "line",
        lineStyle: { color: palette.ink2, width: 1 },
      },
      // Beside the year's column, near the top of the plot, so the card never hides the lines it lists.
      position: (
        point: [number, number],
        _p: unknown,
        _d: unknown,
        _r: unknown,
        size: { contentSize: [number, number]; viewSize: [number, number] },
      ) => {
        const [w] = size.contentSize;
        // A phone: right of the y-axis labels, beside the column when it fits, else as far right as it can go.
        if (compact) {
          const fits = point[0] + 14 + w <= size.viewSize[0] - 4;
          const x = fits ? point[0] + 14 : Math.max(AXIS_ROOM + 4, size.viewSize[0] - w - 4);
          return [x, 18];
        }
        const right = point[0] + 14;
        if (right + w <= size.viewSize[0] - 8) return [right, 18];
        // On the left the legend box holds the top corner: the card goes under it.
        return [Math.max(4, point[0] - w - 14), compact ? 18 : legendBottom + 10];
      },
      formatter: (items: { dataIndex: number }[]) => {
        const i = items[0]?.dataIndex ?? 0;
        const rows = paths.map((p) => {
          const v = p.data[i];
          return `<div style="display:flex;justify-content:space-between;align-items:center;gap:${compact ? 10 : 18}px"><span>${dot(p.color)}${escapeHtml(p.name)}</span><b>${
            v == null ? "—" : escapeHtml(format.compact(v))
          }</b></div>`;
        });
        return [
          `<b style="display:block;margin-bottom:4px">${escapeHtml(categories[i] ?? "")}</b>`,
          ...rows,
        ].join("");
      },
    },
    xAxis: {
      type: "category",
      data: categories,
      boundaryGap: false,
      axisLine: { lineStyle: { color: palette.line } },
      axisTick: { show: false },
      axisLabel: { color: palette.ink2, fontSize: compact ? 10 : 11, hideOverlap: true },
      splitLine: {
        show: true,
        interval: compact ? 4 : 0,
        lineStyle: { color: palette.line, opacity: palette.dark ? 0.55 : 0.7 },
      },
    },
    yAxis: {
      type: "value",
      splitLine: { lineStyle: { color: palette.line, opacity: palette.dark ? 0.55 : 0.7 } },
      axisLabel: {
        color: palette.ink2,
        fontSize: compact ? 10 : 12,
        formatter: (v: number) => format.axis(v),
      },
    },
    series: [...bands, ...lines],
  };
}
