import { dec } from "../money/decimal";
import type { Household } from "../model/household";
import { netWorthOn } from "../model/net-worth";

/** What a shared plan's names become; the app passes words in the reader's language. */
export interface AnonymousLabels {
  household: string;
  person: (n: number) => string;
  account: (n: number) => string;
  liability: (n: number) => string;
  income: (n: number) => string;
  expense: (n: number) => string;
  event: (n: number) => string;
  goal: (n: number) => string;
  path: (n: number) => string;
}

/** Fields that hold an amount of money; everything else (rates, years, dates) keeps its value. */
const MONEY_KEYS = new Set(["balance", "principal", "amount", "target"]);
/** Fields that hold or point to an id; ids can be words ("anna", "sabbatical") and are replaced too. */
const ID_KEYS = new Set([
  "id",
  "ownerId",
  "accountId",
  "toAccountId",
  "securedBy",
  "mainAccountId",
]);
const ID_PREFIX = {
  person: "p",
  account: "a",
  liability: "l",
  income: "f",
  expense: "f",
  event: "e",
  goal: "g",
  path: "s",
};

function renameIds<T>(value: T, ids: Map<string, string>, key = ""): T {
  if (Array.isArray(value)) {
    // The lists of removed items in a path are plain ids.
    return value.map((v) =>
      typeof v === "string" && ids.has(v) ? ids.get(v) : renameIds(v, ids),
    ) as T;
  }
  if (typeof value === "string") return (ID_KEYS.has(key) ? (ids.get(value) ?? value) : value) as T;
  if (value === null || typeof value !== "object") return value;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) out[k] = renameIds(v, ids, k);
  return out as T;
}

function scaleMoney<T>(value: T, factor: ReturnType<typeof dec>): T {
  if (Array.isArray(value)) return value.map((v) => scaleMoney(v, factor)) as T;
  if (value === null || typeof value !== "object") return value;
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(value)) {
    out[key] =
      MONEY_KEYS.has(key) && typeof v === "string"
        ? dec(v).mul(factor).toDecimalPlaces(2).toString()
        : scaleMoney(v, factor);
  }
  return out as T;
}

/**
 * A plan safe to show a stranger: every name is replaced by a generic label and every amount is
 * multiplied by one factor, so that today's net worth equals `base` (or, when the net worth is not
 * positive, today's assets do). Proportions, rates, dates, ages and the structure stay, so the paths
 * and the stress test tell the same story about different numbers.
 */
export function anonymise(h: Household, base: string, today: string, labels: AnonymousLabels) {
  const now = netWorthOn(h, today);
  const reference = now.netWorth.amount.gt(0) ? now.netWorth.amount : now.assets.amount;
  const factor = reference.gt(0) ? dec(base).div(reference) : dec(1);
  const scaled = scaleMoney({ ...h, snapshots: [] }, factor);

  // One label per id, numbered per kind, so a path's changed account keeps its base label and a
  // path's new account gets the next number.
  const names = new Map<string, string>();
  const ids = new Map<string, string>();
  const counts = new Map<string, number>();
  const labelFor = (id: string, kind: keyof typeof ID_PREFIX) => {
    let name = names.get(id);
    if (!name) {
      const n = (counts.get(kind) ?? 0) + 1;
      counts.set(kind, n);
      name = labels[kind](n);
      names.set(id, name);
      ids.set(id, `${ID_PREFIX[kind]}${kind === "expense" ? "x" : ""}${n}`);
    }
    return name;
  };
  const rename = <E extends { id: string; name: string }>(
    list: E[],
    kind: keyof typeof ID_PREFIX,
  ) => list.map((e) => ({ ...e, name: labelFor(e.id, kind) }));
  const renameFlows = (list: Household["flows"]) =>
    list.map((f) => ({ ...f, name: labelFor(f.id, f.kind === "income" ? "income" : "expense") }));

  const accounts = rename(scaled.accounts, "account");
  const liabilities = rename(scaled.liabilities, "liability");
  const flows = renameFlows(scaled.flows);
  const events = rename(scaled.events, "event");
  const people = rename(scaled.people, "person");
  const renamed = {
    ...scaled,
    name: labels.household,
    people,
    accounts,
    liabilities,
    flows,
    events,
    goals: rename(scaled.goals, "goal"),
    scenarios: scaled.scenarios.map((s) => ({
      ...s,
      name: labelFor(s.id, "path"),
      note: "",
      upserts: {
        accounts: rename(s.upserts.accounts, "account"),
        liabilities: rename(s.upserts.liabilities, "liability"),
        flows: renameFlows(s.upserts.flows),
        events: rename(s.upserts.events, "event"),
      },
    })),
  } satisfies Household;
  return renameIds(renamed, ids);
}
