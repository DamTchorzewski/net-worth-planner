import type { Flow, Household, ProjectionYear } from "@engine/index";
import type { ChartPalette } from "../../shared/charts/chart-theme";
import type { SankeyLink, SankeyNode } from "../../shared/charts/options";
import type { Messages } from "../../core/i18n/messages.en";

export interface YearSankey {
  nodes: SankeyNode[];
  links: SankeyLink[];
  /** The same flows as rows for the table alternative. */
  rows: { from: string; to: string; value: number }[];
}

/**
 * Where one projected year's money comes from and goes: incomes, incoming events and money taken from
 * savings flow into the budget; taxes, expense categories, loans, outgoing events, own savings and the
 * surplus flow out. Colours carry meaning (income, tax, cost, saving), never a scenario's colour.
 */
export function yearSankey(
  y: ProjectionYear,
  h: Household,
  p: ChartPalette,
  c: Messages["cashflow"],
  categoryName: (kind: Flow["kind"], category: string) => string,
  /** Expense categories smaller than this share of all outflows are merged into one "other" band. */
  mergeBelow = 0,
): YearSankey {
  const nodes: SankeyNode[] = [];
  const links: SankeyLink[] = [];
  const add = (key: string, label: string, color: string) => {
    if (!nodes.some((n) => n.key === key)) nodes.push({ key, label, color });
  };
  const amount = (id: string) => Number(y.flows[id] ?? 0);
  add("budget", c.budget, p.accent);
  for (const f of h.flows) {
    if (f.kind !== "income" || amount(f.id) <= 0) continue;
    add(`in:${f.id}`, f.name, p.accent);
    links.push({ source: `in:${f.id}`, target: "budget", value: amount(f.id) });
  }
  let eventsIn = 0;
  let eventsOut = 0;
  for (const e of h.events) {
    if (Number(e.date.slice(0, 4)) !== y.year) continue;
    const v = Number(e.amount);
    if (v > 0) eventsIn += v;
    else eventsOut -= v;
  }
  // One-off events were converted to the base currency by the projection; the split keeps the sum.
  const scale = eventsIn - eventsOut !== 0 ? y.events.toNumber() / (eventsIn - eventsOut) : 1;
  if (eventsIn > 0) {
    add("events-in", c.eventsIn, p.accent);
    links.push({ source: "events-in", target: "budget", value: eventsIn * scale });
  }
  const net = y.netCashFlow.toNumber();
  if (net < 0) {
    add("from-savings", c.fromSavings, p.warning);
    links.push({ source: "from-savings", target: "budget", value: -net });
  }
  const out = (key: string, label: string, color: string, value: number) => {
    if (value <= 0) return;
    add(key, label, color);
    links.push({ source: "budget", target: key, value });
  };
  out("taxes", c.kpiTaxes, p.negative, y.taxes.toNumber());
  const byCategory = new Map<string, number>();
  let ownSavings = 0;
  for (const f of h.flows) {
    if (f.kind !== "expense") continue;
    if (f.toAccountId) ownSavings += amount(f.id);
    else byCategory.set(f.category, (byCategory.get(f.category) ?? 0) + amount(f.id));
  }
  const outflows =
    y.taxes.toNumber() +
    y.debtService.toNumber() +
    [...byCategory.values()].reduce((a, b) => a + b, 0);
  let merged = 0;
  for (const [category, value] of [...byCategory].sort((a, b) => b[1] - a[1])) {
    if (category !== "other" && value < outflows * mergeBelow) merged += value;
    else if (category === "other") merged += value;
    else out(`cat:${category}`, categoryName("expense", category), p.ink2, value);
  }
  out("cat:other", categoryName("expense", "other"), p.ink2, merged);
  out("loans", c.kpiLoans, p.warning, y.debtService.toNumber());
  out("events-out", c.eventsOut, p.warning, eventsOut * scale);
  // Own savings flows and the PPK contribution withheld from pay.
  out("saved", c.kpiSaved, p.positive, ownSavings + y.withheld.toNumber());
  out("surplus", c.surplus, p.positive, net);
  const label = (key: string) => nodes.find((n) => n.key === key)?.label ?? key;
  return {
    nodes,
    links,
    rows: links.map((l) => ({ from: label(l.source), to: label(l.target), value: l.value })),
  };
}
