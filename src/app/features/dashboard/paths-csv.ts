import type { PlanPath } from "../../core/state/plan.store";

/** One CSV cell: quoted when it holds a comma, a quote or a line break; numbers as they are. */
function cell(value: string | number): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/**
 * Every path's net worth by year as CSV (comma separated, dot decimals, so any spreadsheet reads it):
 * a column per path in nominal terms, then one per path in today's money. Path names are the person's
 * own text and are quoted when needed.
 */
export function pathsCsv(
  paths: readonly PlanPath[],
  name: (p: PlanPath) => string,
  labels: { year: string; real: string },
): string {
  const base = paths[0];
  if (!base) return "";
  const head = [
    labels.year,
    ...paths.map((p) => name(p)),
    ...paths.map((p) => `${name(p)} (${labels.real})`),
  ];
  const rows = base.projection.years.map((y, i) => [
    y.year,
    ...paths.map((p) => p.projection.years[i]?.netWorth.toFixed() ?? ""),
    ...paths.map((p) => p.projection.years[i]?.netWorthReal.toFixed() ?? ""),
  ]);
  return [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
