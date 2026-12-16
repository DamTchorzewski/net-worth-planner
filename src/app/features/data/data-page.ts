import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from "@angular/core";
import {
  anonymise,
  BANK_PRESETS,
  type BankPreset,
  type ColumnMap,
  decodeStatement,
  type ExpenseCategory,
  type Flow,
  type Household,
  isCurrency,
  isEncrypted,
  isOfx,
  MIN_PASSWORD_LENGTH,
  netWorthOn,
  parseCsv,
  planFromFragment,
  planFromJson,
  PlanFileError,
  planToJson,
  shareFragment,
  statementFromCsv,
  statementFromOfx,
  type StatementSummary,
  summarizeStatement,
} from "@engine/index";
import { Copy, Download, Lock, Upload } from "lucide";
import { Icon } from "../../shared/ui/icon";
import { Format } from "../../core/format/format";
import { I18n } from "../../core/i18n/i18n";
import { Clock } from "../../core/state/clock";
import { newId } from "../../core/state/ids";
import { PlanStore } from "../../core/state/plan.store";
import { Confirm } from "../../shared/ui/confirm";
import { SelectField, TextField } from "../../shared/ui/fields";
import { PageHeader } from "../../shared/ui/page-header";

interface Preview {
  household: Household;
  source: "file" | "link";
}

interface StatementRow {
  key: string;
  label: string;
  kind: "income" | "expense";
  category: ExpenseCategory | "other";
  monthly: number;
  count: number;
}

/** Backups, encrypted backups, share links and bank statements: all read and written in the browser. */
@Component({
  selector: "wl-data-page",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, PageHeader, TextField, SelectField],
  template: `
    <wl-page-header [title]="t().pages.data.title" [lead]="t().pages.data.lead" />
    <p class="wl-hint -mt-4 mb-6">{{ d().privacy }}</p>

    @if (preview(); as p) {
      <section
        aria-labelledby="preview-title"
        class="wl-panel mb-6 border-accent p-5"
        data-testid="plan-preview"
      >
        <h2 id="preview-title" class="text-lg font-semibold" tabindex="-1">
          {{ p.source === "link" ? d().sharedTitle : d().preview }}
        </h2>
        @if (p.source === "link") {
          <p class="mt-1 text-sm text-ink-2">{{ d().sharedLead }}</p>
        }
        <dl class="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
          @for (row of previewRows(); track row.label) {
            <div class="flex justify-between gap-3 border-b border-line py-1">
              <dt class="text-ink-2">{{ row.label }}</dt>
              <dd class="num font-semibold">{{ row.value }}</dd>
            </div>
          }
        </dl>
        <div class="mt-4 flex flex-wrap gap-3">
          <button type="button" class="wl-button" (click)="replace(p)">{{ d().replace }}</button>
          <button type="button" class="wl-button-quiet" (click)="dropPreview()">
            {{ p.source === "link" ? d().sharedIgnore : d().cancel }}
          </button>
        </div>
      </section>
    }
    <p role="status" class="sr-only">{{ announce() }}</p>
    @if (done(); as msg) {
      <p class="wl-panel mb-6 border-positive p-4 text-sm text-positive" data-testid="data-done">
        {{ msg }}
      </p>
    }

    <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <section aria-labelledby="export-title" class="wl-panel flex flex-col gap-3 p-5">
        <h2 id="export-title" class="text-lg font-semibold">{{ d().exportTitle }}</h2>
        <p class="text-sm text-ink-2">{{ d().exportLead }}</p>
        <div class="flex flex-wrap gap-3">
          <button type="button" class="wl-button" (click)="downloadJson()">
            <svg [wlIcon]="icons.Download" [size]="18"></svg>
            {{ d().exportJson }}
          </button>
          <button type="button" class="wl-button-quiet" (click)="downloadCsv()">
            {{ d().exportCsv }}
          </button>
        </div>

        <form
          class="mt-3 flex flex-col gap-3 border-t border-line pt-4"
          aria-labelledby="encrypt-title"
          (submit)="$event.preventDefault(); encrypt()"
        >
          <h3 id="encrypt-title" class="flex items-center gap-2 font-semibold">
            <svg [wlIcon]="icons.Lock" [size]="16"></svg>
            {{ d().encryptTitle }}
          </h3>
          <p class="text-sm text-ink-2">{{ d().encryptLead }}</p>
          <wl-text-field
            name="new-password"
            type="password"
            autocomplete="new-password"
            [label]="d().password"
            [hint]="d().passwordHint(minPassword)"
            [error]="passwordError()"
            [(value)]="password"
          />
          <wl-text-field
            name="repeat-password"
            type="password"
            autocomplete="new-password"
            [label]="d().passwordRepeat"
            [error]="repeatError()"
            [(value)]="repeat"
          />
          <button type="submit" class="wl-button self-start" [disabled]="encrypting()">
            {{ encrypting() ? d().encrypting : d().encrypt }}
          </button>
        </form>
      </section>

      <section aria-labelledby="import-title" class="wl-panel flex flex-col gap-3 p-5">
        <h2 id="import-title" class="text-lg font-semibold">{{ d().importTitle }}</h2>
        <p class="text-sm text-ink-2">{{ d().importLead }}</p>
        <label class="wl-field">
          <span class="wl-label">{{ d().chooseFile }}</span>
          <input
            class="wl-input min-w-0"
            type="file"
            accept=".json,application/json"
            (change)="openPlanFile($event)"
          />
        </label>
        @if (encryptedText()) {
          <form class="flex flex-col gap-3" (submit)="$event.preventDefault(); decrypt()">
            <wl-text-field
              name="backup-password"
              type="password"
              autocomplete="current-password"
              [label]="d().decryptPassword"
              [(value)]="backupPassword"
            />
            <button type="submit" class="wl-button self-start" [disabled]="decrypting()">
              {{ decrypting() ? d().decrypting : d().decrypt }}
            </button>
          </form>
        }
        @if (importError(); as e) {
          <p role="alert" class="text-sm text-negative">{{ e }}</p>
        }

        <div class="mt-3 flex flex-col gap-3 border-t border-line pt-4">
          <h3 class="font-semibold">{{ d().shareTitle }}</h3>
          <p class="text-sm text-ink-2">{{ d().shareLead }}</p>
          <label class="flex min-h-10 items-center gap-3">
            <input
              type="checkbox"
              class="size-5 accent-(--wl-accent)"
              name="anonymous"
              [checked]="anonymous()"
              (change)="anonymous.set($any($event.target).checked); link.set(null)"
            />
            <span
              ><span class="font-semibold">{{ d().anonymous }}</span>
              <span class="block text-sm text-ink-2">{{ d().anonymousHint }}</span></span
            >
          </label>
          @if (anonymous()) {
            <wl-text-field
              name="anonymous-base"
              inputmode="decimal"
              [label]="d().anonymousBase"
              [error]="baseError()"
              [(value)]="anonymousBase"
            />
          }
          <button type="button" class="wl-button-quiet self-start" (click)="createLink()">
            {{ d().shareCreate }}
          </button>
          @if (link(); as l) {
            <label class="wl-field">
              <span class="wl-label">{{ d().shareLink }}</span>
              <input
                class="wl-input font-mono text-xs"
                readonly
                [value]="l"
                (focus)="$any($event.target).select()"
              />
            </label>
            <div class="flex items-center gap-3 text-sm text-ink-2">
              <button type="button" class="wl-button-quiet" (click)="copyLink(l)">
                <svg [wlIcon]="icons.Copy" [size]="16"></svg>
                {{ d().shareCopy }}
              </button>
              <span>{{
                copied() ? d().shareCopied : d().shareLength(fmt.decimal(l.length, 0))
              }}</span>
            </div>
          }
        </div>
      </section>

      <section aria-labelledby="bank-title" class="wl-panel flex flex-col gap-3 p-5 lg:col-span-2">
        <h2 id="bank-title" class="text-lg font-semibold">{{ d().bankTitle }}</h2>
        <p class="max-w-prose text-sm text-ink-2">{{ d().bankLead }}</p>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-[14rem_minmax(0,1fr)]">
          <wl-select-field
            name="bank"
            [label]="d().bank"
            [options]="bankOptions()"
            [value]="bank()"
            (valueChange)="bank.set($any($event))"
          />
          <label class="wl-field">
            <span class="wl-label">{{ d().statementFile }}</span>
            <input
              class="wl-input min-w-0"
              type="file"
              accept=".csv,.ofx,.qfx,.txt,text/csv"
              (change)="openStatement($event)"
            />
          </label>
        </div>

        @if (headers(); as hs) {
          <p class="text-sm text-warning">{{ d().noColumns }}</p>
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <wl-select-field
              name="col-date"
              [label]="d().columnDate"
              [options]="headerOptions()"
              [(value)]="colDate"
            />
            <wl-select-field
              name="col-amount"
              [label]="d().columnAmount"
              [options]="headerOptions()"
              [(value)]="colAmount"
            />
            <wl-select-field
              name="col-description"
              [label]="d().columnDescription"
              [options]="headerOptions()"
              [(value)]="colDescription"
            />
          </div>
          <button type="button" class="wl-button-quiet self-start" (click)="readWithColumns()">
            {{ d().readColumns }}
          </button>
        }
        @if (statementError(); as e) {
          <p role="alert" class="text-sm text-negative">{{ e }}</p>
        }

        @if (statement(); as s) {
          <div data-testid="statement-summary">
            <p class="text-sm font-semibold">
              {{ d().summary(s.count, fmt.date(s.from, "short"), fmt.date(s.to, "short")) }}
            </p>
            @if (skipped() > 0) {
              <p class="text-sm text-ink-2">{{ d().skipped(skipped()) }}</p>
            }
            <div
              class="mt-2 overflow-x-auto"
              tabindex="0"
              role="region"
              [attr.aria-label]="d().bankTitle"
            >
              <table class="wl-table">
                <thead>
                  <tr>
                    <th scope="col">{{ d().include }}</th>
                    <th scope="col">{{ t().common.name }}</th>
                    <th scope="col" class="num">{{ d().perMonth }}</th>
                    <th scope="col" class="num">{{ d().transactions }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (r of rows(); track r.key) {
                    <tr>
                      <td>
                        <input
                          type="checkbox"
                          [id]="'row-' + r.key"
                          [checked]="picked().has(r.key)"
                          (change)="toggle(r.key)"
                        />
                      </td>
                      <th scope="row" class="font-normal">
                        <label [for]="'row-' + r.key">{{ r.label }}</label>
                      </th>
                      <td class="num" [class.text-positive]="r.kind === 'income'">
                        {{ fmt.money(r.monthly, currency(s), { whole: true }) }}
                      </td>
                      <td class="num">{{ r.count }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            <p class="mt-2 text-sm text-ink-2">{{ d().categoriesNote }}</p>
            <button
              type="button"
              class="wl-button mt-3"
              [disabled]="picked().size === 0"
              (click)="addFlows(s)"
            >
              <svg [wlIcon]="icons.Upload" [size]="18"></svg>
              {{ d().addFlows(picked().size) }}
            </button>
          </div>
        }
      </section>
    </div>
  `,
})
export class DataPage {
  protected readonly icons = { Copy, Download, Lock, Upload };
  protected readonly store = inject(PlanStore);
  protected readonly i18n = inject(I18n);
  protected readonly fmt = inject(Format);
  private readonly confirm = inject(Confirm);
  private readonly clock = inject(Clock);
  protected readonly t = this.i18n.t;
  protected readonly d = computed(() => this.t().data);
  protected readonly minPassword = MIN_PASSWORD_LENGTH;

  protected readonly preview = signal<Preview | null>(null);
  protected readonly done = signal<string | null>(null);
  protected readonly announce = signal("");

  protected readonly password = signal("");
  protected readonly repeat = signal("");
  protected readonly tried = signal(false);
  protected readonly encrypting = signal(false);
  protected readonly passwordError = computed(() =>
    this.tried() && this.password().length < MIN_PASSWORD_LENGTH
      ? this.d().passwordShort(MIN_PASSWORD_LENGTH)
      : null,
  );
  protected readonly repeatError = computed(() =>
    this.tried() && !this.passwordError() && this.repeat() !== this.password()
      ? this.d().passwordMismatch
      : null,
  );

  protected readonly encryptedText = signal<string | null>(null);
  protected readonly backupPassword = signal("");
  protected readonly decrypting = signal(false);
  protected readonly importError = signal<string | null>(null);

  protected readonly link = signal<string | null>(null);
  protected readonly copied = signal(false);
  /** Share a version with generic names and amounts scaled to `anonymousBase`. */
  protected readonly anonymous = signal(false);
  protected readonly anonymousBase = signal("100000");
  protected readonly baseError = computed(() =>
    /^\d{1,12}([.,]\d{1,2})?$/.test(this.anonymousBase().replace(/\s/g, "")) &&
    Number(this.anonymousBase().replace(/\s/g, "").replace(",", ".")) > 0
      ? ""
      : this.d().anonymousBaseError,
  );

  protected readonly bank = signal<BankPreset>("auto");
  protected readonly bankOptions = computed(() =>
    (Object.keys(BANK_PRESETS) as BankPreset[]).map((b) => ({
      value: b,
      label: this.d().banks[b],
    })),
  );
  private statementText = "";
  protected readonly headers = signal<string[] | null>(null);
  protected readonly headerOptions = computed(() =>
    (this.headers() ?? []).map((h, i) => ({ value: String(i), label: h || `#${i + 1}` })),
  );
  protected readonly colDate = signal("0");
  protected readonly colAmount = signal("1");
  protected readonly colDescription = signal("2");
  protected readonly statement = signal<StatementSummary | null>(null);
  protected readonly skipped = signal(0);
  protected readonly statementError = signal<string | null>(null);
  protected readonly picked = signal<ReadonlySet<string>>(new Set());

  protected readonly rows = computed<StatementRow[]>(() => {
    const s = this.statement();
    if (!s) return [];
    const income: StatementRow[] =
      s.incomeMonthly > 0
        ? [
            {
              key: "income",
              label: this.d().incomeRow,
              kind: "income",
              category: "other",
              monthly: s.incomeMonthly,
              count: 0,
            },
          ]
        : [];
    return [
      ...income,
      ...s.expenses.map((e) => ({
        key: e.category,
        label: this.t().cashflow.categories[e.category],
        kind: "expense" as const,
        category: e.category,
        monthly: e.monthly,
        count: e.count,
      })),
    ];
  });

  protected readonly previewRows = computed(() => {
    const p = this.preview();
    if (!p) return [];
    const h = p.household;
    const nw = netWorthOn(h, this.clock.today());
    return [
      { label: this.d().previewName, value: h.name },
      { label: this.d().previewPeople, value: String(h.people.length) },
      {
        label: this.d().previewAccounts,
        value: `${h.accounts.length} / ${h.liabilities.length}`,
      },
      { label: this.d().previewFlows, value: String(h.flows.length) },
      { label: this.d().previewPaths, value: String(h.scenarios.length) },
      {
        label: this.d().previewNetWorth,
        value: this.fmt.money(nw.netWorth, nw.currency, { whole: true }),
      },
    ];
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    // Only in the browser: a prerendered page has no link to read.
    afterNextRender(() => {
      void this.readSharedLink();
      // A link opened while this page is already showing changes only the fragment.
      const onHash = () => void this.readSharedLink();
      addEventListener("hashchange", onHash);
      destroyRef.onDestroy(() => removeEventListener("hashchange", onHash));
    });
  }

  private async readSharedLink(): Promise<void> {
    if (typeof location === "undefined" || !location.hash.includes("plan=")) return;
    try {
      const household = await planFromFragment(location.hash);
      if (household) this.showPreview({ household, source: "link" });
    } catch (e) {
      this.importError.set(this.explain(e));
    }
  }

  private showPreview(p: Preview): void {
    this.done.set(null);
    this.preview.set(p);
    setTimeout(() => document.getElementById("preview-title")?.focus());
  }

  protected dropPreview(): void {
    if (this.preview()?.source === "link") this.clearFragment();
    this.preview.set(null);
  }

  private clearFragment(): void {
    history.replaceState(history.state, "", location.pathname + location.search);
  }

  protected async replace(p: Preview): Promise<void> {
    const ok = await this.confirm.ask(
      this.d().replaceTitle,
      this.d().replaceBody,
      this.d().replace,
    );
    if (!ok) return;
    this.store.replace(p.household);
    if (p.source === "link") this.clearFragment();
    this.preview.set(null);
    this.done.set(this.d().replaced);
    this.announce.set(this.d().replaced);
  }

  private stamp(): string {
    return this.clock.today();
  }

  private save(name: string, text: string, type: string): void {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.announce.set(this.d().downloaded(name));
  }

  protected downloadJson(): void {
    const h = this.store.household();
    if (h) this.save(`wealthlab-plan-${this.stamp()}.json`, planToJson(h), "application/json");
  }

  protected downloadCsv(): void {
    const p = this.store.projection();
    if (!p) return;
    const head = [
      "year",
      "income",
      "expenses",
      "taxes",
      "debt_service",
      "net_cash_flow",
      "assets",
      "liabilities",
      "net_worth",
      "net_worth_real",
    ];
    const lines = p.years.map((y) =>
      [
        y.year,
        y.income,
        y.expenses,
        y.taxes,
        y.debtService,
        y.netCashFlow,
        y.assets,
        y.liabilities,
        y.netWorth,
        y.netWorthReal,
      ]
        .map((v) => (typeof v === "number" ? String(v) : v.toFixed()))
        .join(","),
    );
    this.save(
      `wealthlab-projection-${this.stamp()}.csv`,
      [head.join(","), ...lines].join("\r\n") + "\r\n",
      "text/csv",
    );
  }

  protected async encrypt(): Promise<void> {
    this.tried.set(true);
    const h = this.store.household();
    if (!h || this.passwordError() || this.repeatError()) return;
    this.encrypting.set(true);
    try {
      const { encryptPlan } = await import("@engine/io/encrypted-file");
      const text = await encryptPlan(h, this.password());
      this.save(`wealthlab-plan-${this.stamp()}-encrypted.json`, text, "application/json");
      this.password.set("");
      this.repeat.set("");
      this.tried.set(false);
    } finally {
      this.encrypting.set(false);
    }
  }

  protected async openPlanFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    this.importError.set(null);
    this.encryptedText.set(null);
    this.preview.set(null);
    if (!file) return;
    let text: string;
    try {
      text = await file.text();
    } catch {
      this.importError.set(this.d().errors.read);
      return;
    }
    if (isEncrypted(text)) {
      this.encryptedText.set(text);
      return;
    }
    try {
      this.showPreview({ household: planFromJson(text), source: "file" });
    } catch (e) {
      this.importError.set(this.explain(e));
    }
  }

  protected async decrypt(): Promise<void> {
    const text = this.encryptedText();
    if (!text) return;
    this.decrypting.set(true);
    this.importError.set(null);
    try {
      const { decryptPlan } = await import("@engine/io/encrypted-file");
      const household = await decryptPlan(text, this.backupPassword());
      this.encryptedText.set(null);
      this.backupPassword.set("");
      this.showPreview({ household, source: "file" });
    } catch (e) {
      this.importError.set(this.explain(e));
    } finally {
      this.decrypting.set(false);
    }
  }

  private explain(e: unknown): string {
    const errors = this.d().errors;
    const reason = (e as { reason?: string })?.reason;
    if (e instanceof PlanFileError && e.reason === "invalid") return errors.invalid(e.message);
    if (reason && reason in errors && reason !== "invalid") {
      return errors[reason as Exclude<keyof typeof errors, "invalid">];
    }
    return errors.read;
  }

  protected async createLink(): Promise<void> {
    const h = this.store.household();
    if (!h) return;
    if (this.anonymous() && this.baseError()) return;
    const shared = this.anonymous()
      ? anonymise(
          h,
          this.anonymousBase().replace(/\s/g, "").replace(",", "."),
          this.clock.today(),
          this.d().anonymousLabels,
        )
      : h;
    const fragment = await shareFragment(shared);
    this.copied.set(false);
    this.link.set(`${location.origin}${this.i18n.link("/data")}#${fragment}`);
  }

  protected async copyLink(link: string): Promise<void> {
    await navigator.clipboard.writeText(link);
    this.copied.set(true);
    this.announce.set(this.d().shareCopied);
  }

  protected async openStatement(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    this.statement.set(null);
    this.headers.set(null);
    this.statementError.set(null);
    this.done.set(null);
    if (!file) return;
    const preset = BANK_PRESETS[this.bank()];
    try {
      const text = decodeStatement(new Uint8Array(await file.arrayBuffer()), preset.encoding);
      this.statementText = text;
      if (isOfx(text)) {
        this.show(statementFromOfx(text));
        return;
      }
      let parsed = statementFromCsv(text, { delimiter: preset.delimiter });
      if (!parsed.columns && preset.delimiter !== "auto") parsed = statementFromCsv(text);
      if (!parsed.columns) {
        this.headers.set(parseCsv(text)[0] ?? []);
        return;
      }
      this.show(parsed);
    } catch {
      this.statementError.set(this.d().errors.read);
    }
  }

  protected readWithColumns(): void {
    const columns: ColumnMap = {
      header: 0,
      date: Number(this.colDate()),
      amount: Number(this.colAmount()),
      description: Number(this.colDescription()),
    };
    this.show(statementFromCsv(this.statementText, { columns }));
  }

  private show(parsed: {
    transactions: Parameters<typeof summarizeStatement>[0];
    skipped: number;
  }) {
    const summary = summarizeStatement(parsed.transactions);
    if (!summary) {
      this.statementError.set(this.d().noTransactions);
      return;
    }
    this.headers.set(null);
    this.skipped.set(parsed.skipped);
    this.statement.set(summary);
    this.picked.set(new Set(this.rows().map((r) => r.key)));
  }

  protected toggle(key: string): void {
    const next = new Set(this.picked());
    if (next.has(key)) next.delete(key);
    else next.add(key);
    this.picked.set(next);
  }

  protected currency(s: StatementSummary): string {
    return s.currency && isCurrency(s.currency) ? s.currency : this.store.currency();
  }

  protected addFlows(s: StatementSummary): void {
    const currency = this.currency(s) as Flow["currency"];
    const flows: Flow[] = this.rows()
      .filter((r) => this.picked().has(r.key))
      .map((r) => ({
        id: newId("flow"),
        name: r.kind === "income" ? this.d().incomeName : this.d().expenseName(r.label),
        kind: r.kind,
        category: r.kind === "income" ? "other" : r.category,
        amount: String(Math.round(r.monthly)),
        currency,
        every: "month",
        growth: "inflation",
        growthRate: "0",
        gross: false,
        ppk: false,
      }));
    this.store.addFlows(flows);
    this.statement.set(null);
    this.done.set(this.d().added(flows.length));
    this.announce.set(this.d().added(flows.length));
  }
}
