import type { AssetKind, Flow, Household, ProjectionYear } from "@engine/index";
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
 * savings flow into the budget; taxes, expense categories, loans and outgoing events flow out, and what is
 * kept flows into one savings band that splits by the kind of account it lands in (own savings flows by
 * their account, PPK withheld from pay into the PPK account, the surplus into the main account). Each
 * band has its own colour, as in the concept: income blue, taxes red, costs violet, loans amber, savings
 * green, and each kind of account its own (`kindColor`); every node is named, so colour is never alone.
 */
export function yearSankey(
  y: ProjectionYear,
  h: Household,
  p: ChartPalette,
  c: Messages["cashflow"],
  categoryName: (kind: Flow["kind"], category: string) => string,
  /** Names an account kind; `mainAccountId` is where the projection puts the surplus. */
  place: { kindName: (kind: AssetKind) => string; mainAccountId?: string | undefined },
  /** Expense categories smaller than this share of all outflows are merged into one "other" band. */
  mergeBelow = 0,
  /** A phone's diagram: all incomes as one band and all expense categories as one. */
  compact = false,
): YearSankey {
  const nodes: SankeyNode[] = [];
  const links: SankeyLink[] = [];
  const add = (key: string, label: string, color: string) => {
    if (!nodes.some((n) => n.key === key)) nodes.push({ key, label, color });
  };
  const amount = (id: string) => Number(y.flows[id] ?? 0);
  const income = p.scenarios[0];
  const costs = p.scenarios[1];
  const saved = p.scenarios[2];
  add("budget", c.budget, p.accent);
  let incomes = 0;
  for (const f of h.flows) {
    if (f.kind !== "income" || amount(f.id) <= 0) continue;
    if (compact) {
      incomes += amount(f.id);
      continue;
    }
    add(`in:${f.id}`, f.name, income);
    links.push({ source: `in:${f.id}`, target: "budget", value: amount(f.id) });
  }
  // On a phone the incomes are the budget itself when nothing else flows in (three columns, not four).
  const onlyIncome = compact && eventsInOf(h, y.year) === 0 && y.netCashFlow.toNumber() >= 0;
  if (onlyIncome) nodes[0] = { key: "budget", label: c.kpiIncome, color: income };
  else if (incomes > 0) {
    add("in:all", c.kpiIncome, income);
    links.push({ source: "in:all", target: "budget", value: incomes });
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
    add("events-in", c.eventsIn, income);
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
  // What is kept, by the kind of account it lands in (insertion order = drawing order).
  const kept = new Map<AssetKind | "surplus", number>();
  const keep = (kind: AssetKind | "surplus", value: number) => {
    if (value > 0) kept.set(kind, (kept.get(kind) ?? 0) + value);
  };
  const kindOf = (id: string | undefined) => h.accounts.find((a) => a.id === id)?.kind;
  for (const f of h.flows) {
    if (f.kind !== "expense") continue;
    if (f.toAccountId) keep(kindOf(f.toAccountId) ?? "other", amount(f.id));
    else byCategory.set(f.category, (byCategory.get(f.category) ?? 0) + amount(f.id));
  }
  const outflows =
    y.taxes.toNumber() +
    y.debtService.toNumber() +
    [...byCategory.values()].reduce((a, b) => a + b, 0);
  let merged = 0;
  if (compact)
    out(
      "cat:all",
      c.kpiExpenses,
      costs,
      [...byCategory.values()].reduce((a, b) => a + b, 0),
    );
  for (const [category, value] of compact ? [] : [...byCategory].sort((a, b) => b[1] - a[1])) {
    if (category !== "other" && value < outflows * mergeBelow) merged += value;
    else if (category === "other") merged += value;
    else out(`cat:${category}`, categoryName("expense", category), costs, value);
  }
  out("cat:other", categoryName("expense", "other"), costs, merged);
  out("loans", c.kpiLoans, p.warning, y.debtService.toNumber());
  out("events-out", c.eventsOut, p.warning, eventsOut * scale);
  keep(h.accounts.find((a) => a.wrapper === "ppk")?.kind ?? "pension", y.withheld.toNumber());
  keep(kindOf(place.mainAccountId) ?? "surplus", net);
  const savings = [...kept.values()].reduce((a, b) => a + b, 0);
  if (compact) {
    // A phone has room for a few bands: accounts that get under 15 % of the savings join "other".
    for (const [kind, value] of [...kept]) {
      if (kind === "other" || value >= savings * 0.15) continue;
      kept.delete(kind);
      kept.set("other", (kept.get("other") ?? 0) + value);
    }
  }
  out("savings", c.savings, saved, savings);
  for (const [kind, value] of kept) {
    const key = `kind:${kind}`;
    add(key, kind === "surplus" ? c.surplus : place.kindName(kind), kindColor(kind, p));
    links.push({ source: "savings", target: key, value });
  }
  const label = (key: string) => nodes.find((n) => n.key === key)?.label ?? key;
  return {
    nodes,
    links,
    rows: links.map((l) => ({ from: label(l.source), to: label(l.target), value: l.value })),
  };
}

/**
 * The colour of a kind of account, shared by the flow diagrams and the overview's allocation: market
 * funds blue, property red, cash green, bonds violet, pension amber, the rest grey.
 */
export function kindColor(kind: AssetKind | "surplus", p: ChartPalette): string {
  switch (kind) {
    case "etf":
    case "stock":
    case "crypto":
      return p.scenarios[0];
    case "real-estate":
      return p.scenarios[3];
    case "cash":
    case "savings":
    case "surplus":
      return p.positive;
    case "bond":
    case "treasury-bond":
      return p.scenarios[1];
    case "pension":
      return p.warning;
    default:
      return p.ink2;
  }
}

/** The positive one-off events of a year (money coming in). */
function eventsInOf(h: Household, year: number): number {
  return h.events
    .filter((e) => Number(e.date.slice(0, 4)) === year && Number(e.amount) > 0)
    .reduce((s, e) => s + Number(e.amount), 0);
}
