import type { ExpenseCategory } from "../model/household";

/**
 * Bank statements, read in the browser and never stored: CSV exports of Polish banks and OFX/QFX.
 * The transactions become a summary (average income and spending per month by category) the person
 * can turn into flows of the plan.
 */
export interface Transaction {
  /** ISO date. */
  date: string;
  /** Positive = money in, negative = money out, in the account's currency. */
  amount: number;
  description: string;
  currency?: string;
}

/**
 * Bank presets choose the text encoding and the delimiter; the columns are found by their headers,
 * so a bank that renames a column still works if the new name is one of the aliases below.
 */
export const BANK_PRESETS = {
  auto: { encoding: "auto", delimiter: "auto" },
  pko: { encoding: "windows-1250", delimiter: "," },
  mbank: { encoding: "windows-1250", delimiter: ";" },
  ing: { encoding: "windows-1250", delimiter: ";" },
  santander: { encoding: "utf-8", delimiter: "," },
  pekao: { encoding: "utf-8", delimiter: ";" },
  millennium: { encoding: "utf-8", delimiter: "," },
  revolut: { encoding: "utf-8", delimiter: "," },
} as const;
export type BankPreset = keyof typeof BANK_PRESETS;

const ALIASES = {
  date: [
    "data operacji",
    "data transakcji",
    "data księgowania",
    "data waluty",
    "data",
    "date",
    "started date",
    "completed date",
    "transaction date",
    "booking date",
  ],
  amount: [
    "kwota",
    "kwota operacji",
    "kwota transakcji",
    "kwota transakcji (waluta rachunku)",
    "kwota w walucie rachunku",
    "amount",
    "obciążenia/uznania",
  ],
  description: [
    "opis operacji",
    "opis transakcji",
    "opis",
    "tytuł",
    "tytuł operacji",
    "tytułem",
    "dane kontrahenta",
    "nadawca / odbiorca",
    "nazwa odbiorcy/nadawcy",
    "odbiorca/zleceniodawca",
    "szczegóły",
    "description",
    "title",
    "merchant",
  ],
  currency: ["waluta", "waluta rachunku", "currency"],
} as const;
export type Column = keyof typeof ALIASES;
export type ColumnMap = Partial<Record<Column, number>> & { header: number };

export function decodeStatement(bytes: Uint8Array, encoding = "auto"): string {
  if (encoding !== "auto") return new TextDecoder(encoding).decode(bytes).replace(/^\uFEFF/, "");
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/^\uFEFF/, "");
  } catch {
    // Most Polish banks still export CSV in Windows-1250.
    return new TextDecoder("windows-1250").decode(bytes);
  }
}

/** RFC 4180 CSV with a guessed or given delimiter; quoted fields may hold delimiters and newlines. */
export function parseCsv(text: string, delimiter = "auto"): string[][] {
  const d = delimiter === "auto" ? guessDelimiter(text) : delimiter;
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"' && field.trim() === "") {
      quoted = true;
      field = "";
    } else if (c === d) {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((f) => f.trim() !== ""));
}

function guessDelimiter(text: string): string {
  const sample = text.split(/\r?\n/).slice(0, 40).join("\n");
  const counts = [";", ",", "\t"].map((d) => ({ d, n: sample.split(d).length }));
  return counts.sort((a, b) => b.n - a.n)[0]!.d;
}

const norm = (s: string) =>
  s.trim().toLowerCase().replace(/^#/, "").replace(/[:]$/, "").replace(/\s+/g, " ");

/** Finds the header row (the first with a date and an amount column) and the columns by alias. */
export function detectColumns(rows: readonly string[][]): ColumnMap | null {
  for (let r = 0; r < Math.min(rows.length, 40); r++) {
    const cells = rows[r]!.map(norm);
    const find = (col: Column) => {
      for (const alias of ALIASES[col]) {
        const i = cells.indexOf(alias);
        if (i >= 0) return i;
      }
      return undefined;
    };
    const date = find("date");
    const amount = find("amount");
    if (date === undefined || amount === undefined) continue;
    const map: ColumnMap = { header: r, date, amount };
    const description = find("description");
    const currency = find("currency");
    if (description !== undefined) map.description = description;
    if (currency !== undefined) map.currency = currency;
    return map;
  }
  return null;
}

/** "−1 234,56 PLN", "-1,234.56", "1.234,56" → a number; NaN when it is not an amount. */
export function parseStatementAmount(text: string): number {
  let s = text.replace(/[\s\u00a0\u202f]/g, "").replace(/[\u2212\u2013]/g, "-");
  s = s.replace(/[A-Za-z]{3}$/, "").replace(/^[A-Za-z]{3}/, "");
  const comma = s.lastIndexOf(",");
  const dot = s.lastIndexOf(".");
  if (comma >= 0 && dot >= 0) {
    s = comma > dot ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (comma >= 0) {
    s = /,\d{1,2}$/.test(s)
      ? s.replace(/,(?=\d{1,2}$)/, ".").replace(/,/g, "")
      : s.replace(/,/g, "");
  }
  return /^[+-]?\d+(\.\d+)?$/.test(s) ? Number(s) : Number.NaN;
}

/** "2026-11-03", "03.11.2026", "03-11-2026", "03/11/2026", with an optional time → ISO date. */
export function parseStatementDate(text: string): string | null {
  const s = text.trim();
  let m = /^(\d{4})[-./](\d{1,2})[-./](\d{1,2})/.exec(s);
  if (m) return iso(+m[1]!, +m[2]!, +m[3]!);
  m = /^(\d{1,2})[-./](\d{1,2})[-./](\d{4})/.exec(s);
  if (m) return iso(+m[3]!, +m[2]!, +m[1]!);
  m = /^(\d{4})(\d{2})(\d{2})/.exec(s);
  if (m) return iso(+m[1]!, +m[2]!, +m[3]!);
  return null;
}

function iso(y: number, mo: number, d: number): string | null {
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export interface ParsedStatement {
  transactions: Transaction[];
  /** Rows after the header that were not transactions (summaries, blank amounts). */
  skipped: number;
  columns: ColumnMap | null;
  headers: string[];
}

export function statementFromCsv(
  text: string,
  options: { delimiter?: string; columns?: ColumnMap } = {},
): ParsedStatement {
  const rows = parseCsv(text, options.delimiter ?? "auto");
  const columns = options.columns ?? detectColumns(rows);
  if (!columns || columns.date === undefined || columns.amount === undefined) {
    return { transactions: [], skipped: rows.length, columns: null, headers: rows[0] ?? [] };
  }
  const transactions: Transaction[] = [];
  let skipped = 0;
  for (const row of rows.slice(columns.header + 1)) {
    const date = parseStatementDate(row[columns.date] ?? "");
    const amount = parseStatementAmount(row[columns.amount] ?? "");
    if (!date || !Number.isFinite(amount)) {
      skipped++;
      continue;
    }
    const description =
      columns.description !== undefined ? (row[columns.description] ?? "").trim() : "";
    const currency =
      columns.currency !== undefined ? (row[columns.currency] ?? "").trim().toUpperCase() : "";
    transactions.push({
      date,
      amount,
      description,
      ...(/^[A-Z]{3}$/.test(currency) ? { currency } : {}),
    });
  }
  return { transactions, skipped, columns, headers: rows[columns.header] ?? [] };
}

/** OFX 1 (SGML) and 2 (XML), including QFX: the STMTTRN blocks of every statement. */
export function statementFromOfx(text: string): ParsedStatement {
  const tag = (block: string, name: string) => {
    const m = new RegExp(`<${name}>([^<\\r\\n]*)`, "i").exec(block);
    return m ? m[1]!.trim() : "";
  };
  const currency = tag(text, "CURDEF").toUpperCase();
  const transactions: Transaction[] = [];
  let skipped = 0;
  for (const m of text.matchAll(
    /<STMTTRN>([\s\S]*?)(?=<\/STMTTRN>|<STMTTRN>|<\/BANKTRANLIST>)/gi,
  )) {
    const block = m[1]!;
    const date = parseStatementDate(tag(block, "DTPOSTED"));
    const amount = parseStatementAmount(tag(block, "TRNAMT"));
    if (!date || !Number.isFinite(amount)) {
      skipped++;
      continue;
    }
    const description = [tag(block, "NAME"), tag(block, "MEMO")].filter(Boolean).join(" · ");
    transactions.push({
      date,
      amount,
      description: decodeEntities(description),
      ...(/^[A-Z]{3}$/.test(currency) ? { currency } : {}),
    });
  }
  return { transactions, skipped, columns: null, headers: [] };
}

function decodeEntities(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

export function isOfx(text: string): boolean {
  return /<OFX>|OFXHEADER/i.test(text.slice(0, 2000));
}

/** Keyword rules per expense category: shop and utility names common in Poland, and plain words. */
const RULES: [ExpenseCategory, RegExp][] = [
  [
    "insurance",
    /\b(ubezpiecz\w*|insurance|pzu|warta|allianz|hestia|generali|axa|link4|compensa)\b/i,
  ],
  [
    "housing",
    /\b(czynsz\w*|rent|najem|wspólnota|spółdzielnia|tauron|pge|enea|energa|pgnig|prąd\w*|gaz\w*|wodociąg\w*|internet|orange|t-mobile|play|upc|vectra|netia|inea)\b/i,
  ],
  [
    "transport",
    /\b(orlen|shell|circle k|lotos|moya|amic|paliwo|stacja paliw|uber(?! eats)|bolt|pkp|intercity|koleje|jakdojade|mpk|ztm|parking\w*|autostrada)\b/i,
  ],
  ["health", /\b(apteka|pharmacy|medicover|lux ?med|enel-med|dentyst\w*|lekarz|przychodnia)\b/i],
  ["children", /\b(przedszkol\w*|żłob\w*|smyk|pampers|zabawk\w*)\b/i],
  ["education", /\b(szkoł\w*|kurs\w*|udemy|coursera|uczelni\w*|czesne)\b/i],
  [
    "leisure",
    /\b(netflix|spotify|hbo|disney|youtube|empik|kino|cinema|restaurac\w*|restaurant|pyszne|glovo|wolt|uber eats|mcdonald\w*|kfc|booking|airbnb|ryanair|wizz)\b/i,
  ],
  [
    "living",
    /\b(biedronka|lidl|kaufland|auchan|carrefour|żabka|zabka|netto|dino|lewiatan|stokrotka|rossmann|hebe|piekarnia|supermarket|grocery|market)\b/i,
  ],
];

export function categorize(description: string): ExpenseCategory {
  for (const [category, re] of RULES) if (re.test(description)) return category;
  return "other";
}

export interface StatementSummary {
  from: string;
  to: string;
  /** Length of the statement in months (days / 30.44), at least one. */
  months: number;
  count: number;
  currency: string | null;
  /** Average money in per month. */
  incomeMonthly: number;
  /** Average spending per month by category, largest first. */
  expenses: { category: ExpenseCategory; monthly: number; count: number }[];
}

export function summarizeStatement(transactions: readonly Transaction[]): StatementSummary | null {
  if (transactions.length === 0) return null;
  const dates = transactions.map((t) => t.date).sort();
  const from = dates[0]!;
  const to = dates.at(-1)!;
  const days = (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1;
  const months = Math.max(1, days / 30.44);
  const currencies = new Set(transactions.map((t) => t.currency).filter(Boolean));
  let income = 0;
  const by = new Map<ExpenseCategory, { sum: number; count: number }>();
  for (const t of transactions) {
    if (t.amount >= 0) {
      income += t.amount;
      continue;
    }
    const c = categorize(t.description);
    const e = by.get(c) ?? { sum: 0, count: 0 };
    e.sum += -t.amount;
    e.count++;
    by.set(c, e);
  }
  const round = (v: number) => Math.round(v * 100) / 100;
  return {
    from,
    to,
    months: round(months),
    count: transactions.length,
    currency: currencies.size === 1 ? [...currencies][0]! : null,
    incomeMonthly: round(income / months),
    expenses: [...by]
      .map(([category, e]) => ({ category, monthly: round(e.sum / months), count: e.count }))
      .sort((a, b) => b.monthly - a.monthly),
  };
}
