import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  viewChild,
} from "@angular/core";
import { RouterLink } from "@angular/router";
import {
  type Account,
  ASSET_KINDS,
  CURRENCY_CODES,
  type CurrencyCode,
  type Liability,
  liabilityBalanceOn,
  amortise,
} from "@engine/index";
import { LucidePencil, LucidePlus, LucideTrash2 } from "@lucide/angular";
import { NbpRates } from "../../core/fx/nbp";
import { Format } from "../../core/format/format";
import { I18n } from "../../core/i18n/i18n";
import { PlanStore } from "../../core/state/plan.store";
import { Preferences } from "../../core/state/preferences";
import { Chart } from "../../shared/charts/chart";
import { ChartTheme } from "../../shared/charts/chart-theme";
import { lineChart } from "../../shared/charts/options";
import { Confirm } from "../../shared/ui/confirm";
import { Dialog } from "../../shared/ui/dialog";
import { parseAmount, SelectField, TextField } from "../../shared/ui/fields";
import { PageHeader } from "../../shared/ui/page-header";
import { AssetForm } from "./asset-form";
import { LiabilityForm } from "./liability-form";

/** Assets, liabilities, exchange rates and the recorded history of the net worth. */
@Component({
  selector: "wl-net-worth-page",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    PageHeader,
    Dialog,
    AssetForm,
    LiabilityForm,
    Chart,
    TextField,
    SelectField,
    RouterLink,
    LucidePlus,
    LucidePencil,
    LucideTrash2,
  ],
  template: `
    <wl-page-header [title]="t().pages.netWorth.title" [lead]="t().pages.netWorth.lead">
      <button type="button" class="wl-button" (click)="editAsset(null)">
        <svg lucidePlus [size]="18" aria-hidden="true"></svg>{{ t().netWorth.addAsset }}
      </button>
      <button type="button" class="wl-button-quiet" (click)="editLiability(null)">
        <svg lucidePlus [size]="18" aria-hidden="true"></svg>{{ t().netWorth.addLiability }}
      </button>
    </wl-page-header>

    @if (nw(); as nw) {
      <section class="grid gap-4 md:grid-cols-3" [attr.aria-label]="t().netWorth.summary">
        <div class="wl-panel p-5">
          <p class="wl-kpi-label">{{ t().dashboard.netWorthToday }}</p>
          <p class="wl-kpi mt-1" data-testid="net-worth">{{ fmt.money(nw.netWorth) }}</p>
        </div>
        <div class="wl-panel p-5">
          <p class="wl-kpi-label">{{ t().dashboard.assets }}</p>
          <p class="wl-kpi mt-1 text-positive">{{ fmt.money(nw.assets) }}</p>
        </div>
        <div class="wl-panel p-5">
          <p class="wl-kpi-label">{{ t().dashboard.liabilities }}</p>
          <p class="wl-kpi mt-1">{{ fmt.money(nw.liabilities) }}</p>
        </div>
      </section>

      @for (code of nw.missingRates; track code) {
        <p role="status" class="mt-4 rounded-control border border-warning px-4 py-3 text-warning">
          {{ t().netWorth.missingRate(code) }}
        </p>
      }

      <div class="mt-8 grid gap-8 xl:grid-cols-[1fr_20rem]">
        <section aria-labelledby="assets-title" class="min-w-0">
          <h2 id="assets-title" class="mb-3 text-xl font-semibold">
            {{ t().netWorth.assetsTitle }}
          </h2>
          @if (assetRows().length === 0) {
            <p class="wl-panel p-5 text-ink-2">{{ t().netWorth.noAssets }}</p>
          } @else {
            <div class="wl-panel overflow-x-auto">
              <table class="wl-table">
                <caption class="sr-only">
                  {{
                    t().netWorth.assetsTitle
                  }}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">{{ t().common.name }}</th>
                    <th scope="col">{{ t().netWorth.kind }}</th>
                    <th scope="col" class="num">{{ t().netWorth.balance }}</th>
                    <th scope="col" class="num">{{ t().netWorth.inBase(currency()) }}</th>
                    <th scope="col" class="num">{{ t().netWorth.rate }}</th>
                    <th scope="col">
                      <span class="sr-only">{{ t().common.actions }}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  @for (row of assetRows(); track row.account.id) {
                    <tr>
                      <th scope="row" class="font-semibold text-ink">
                        {{ row.account.name }}
                        @if (row.account.wrapper !== "none") {
                          <span
                            class="ml-1 rounded-sm bg-accent-soft px-1.5 py-0.5 text-xs font-semibold"
                            >{{ t().kinds.wrapper[row.account.wrapper] }}</span
                          >
                        }
                      </th>
                      <td class="text-ink-2">{{ t().kinds.asset[row.account.kind] }}</td>
                      <td class="num">
                        {{ fmt.money(row.account.balance, row.account.currency) }}
                      </td>
                      <td class="num">
                        {{ row.inBase ? fmt.money(row.inBase, currency()) : "—" }}
                      </td>
                      <td class="num text-ink-2">{{ fmt.percent(row.account.annualReturn) }}</td>
                      <td class="text-right whitespace-nowrap">
                        <button
                          type="button"
                          class="wl-icon-button"
                          [attr.aria-label]="t().common.editNamed(row.account.name)"
                          (click)="editAsset(row.account)"
                        >
                          <svg lucidePencil [size]="17" aria-hidden="true"></svg>
                        </button>
                        <button
                          type="button"
                          class="wl-icon-button"
                          [attr.aria-label]="t().common.deleteNamed(row.account.name)"
                          (click)="deleteAsset(row.account)"
                        >
                          <svg lucideTrash2 [size]="17" aria-hidden="true"></svg>
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }

          <h2 id="liabilities-title" class="mt-8 mb-3 text-xl font-semibold">
            {{ t().netWorth.liabilitiesTitle }}
          </h2>
          @if (debtRows().length === 0) {
            <p class="wl-panel p-5 text-ink-2">{{ t().netWorth.noLiabilities }}</p>
          } @else {
            <div class="wl-panel overflow-x-auto">
              <table class="wl-table" aria-labelledby="liabilities-title">
                <thead>
                  <tr>
                    <th scope="col">{{ t().common.name }}</th>
                    <th scope="col">{{ t().netWorth.kind }}</th>
                    <th scope="col" class="num">{{ t().netWorth.balance }}</th>
                    <th scope="col" class="num">{{ t().netWorth.inBase(currency()) }}</th>
                    <th scope="col">{{ t().netWorth.schedule }}</th>
                    <th scope="col">
                      <span class="sr-only">{{ t().common.actions }}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  @for (row of debtRows(); track row.liability.id) {
                    <tr>
                      <th scope="row" class="font-semibold text-ink">{{ row.liability.name }}</th>
                      <td class="text-ink-2">{{ t().kinds.liability[row.liability.kind] }}</td>
                      <td class="num">{{ fmt.money(row.balance) }}</td>
                      <td class="num">
                        {{ row.inBase ? fmt.money(row.inBase, currency()) : "—" }}
                      </td>
                      <td class="text-ink-2">
                        @if (row.endsOn) {
                          <a
                            class="underline decoration-line-strong underline-offset-4 hover:decoration-ink"
                            [routerLink]="i18n.link('/loans')"
                            [queryParams]="{ loan: row.liability.id }"
                            >{{ t().netWorth.endsOn(fmt.date(row.endsOn, "month")) }}</a
                          >
                        } @else {
                          —
                        }
                      </td>
                      <td class="text-right whitespace-nowrap">
                        <button
                          type="button"
                          class="wl-icon-button"
                          [attr.aria-label]="t().common.editNamed(row.liability.name)"
                          (click)="editLiability(row.liability)"
                        >
                          <svg lucidePencil [size]="17" aria-hidden="true"></svg>
                        </button>
                        <button
                          type="button"
                          class="wl-icon-button"
                          [attr.aria-label]="t().common.deleteNamed(row.liability.name)"
                          (click)="deleteLiability(row.liability)"
                        >
                          <svg lucideTrash2 [size]="17" aria-hidden="true"></svg>
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </section>

        <section aria-labelledby="allocation-title" class="min-w-0">
          <h2 id="allocation-title" class="mb-3 text-xl font-semibold">
            {{ t().netWorth.allocation }}
          </h2>
          <div class="wl-panel p-5">
            <p class="wl-hint mb-4">{{ t().netWorth.allocationLabel }}</p>
            <ul class="flex flex-col gap-3">
              @for (slice of allocation(); track slice.kind) {
                <li>
                  <div class="flex items-baseline justify-between gap-3 text-sm">
                    <span class="font-semibold">{{ t().kinds.asset[slice.kind] }}</span>
                    <span class="num text-ink-2"
                      >{{ fmt.percent(slice.share) }} ·
                      {{ fmt.money(slice.amount, currency(), { whole: true }) }}</span
                    >
                  </div>
                  <div class="mt-1 h-2 rounded-full bg-surface-2" aria-hidden="true">
                    <div class="h-2 rounded-full bg-accent" [style.width.%]="slice.share"></div>
                  </div>
                </li>
              } @empty {
                <li class="text-ink-2">—</li>
              }
            </ul>
          </div>
        </section>
      </div>

      <section aria-labelledby="history-title" class="mt-10">
        <div class="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="history-title" class="text-xl font-semibold">{{ t().netWorth.history }}</h2>
            <p class="wl-hint mt-1">{{ t().netWorth.historyHint }}</p>
          </div>
          <button type="button" class="wl-button-quiet" (click)="snapshot()">
            {{ t().netWorth.takeSnapshot }}
          </button>
        </div>
        <p role="status" class="sr-only">{{ status() }}</p>
        @if (snapshots().length === 0) {
          <p class="wl-panel p-5 text-ink-2">{{ t().netWorth.noHistory }}</p>
        } @else {
          <div class="wl-panel p-4">
            @if (snapshots().length > 1) {
              <wl-chart
                [options]="historyChart()"
                [label]="t().netWorth.historyLabel(snapshots().length)"
                height="260px"
              />
            }
            <details class="mt-2" [open]="snapshots().length === 1">
              <summary class="cursor-pointer py-2 font-semibold">{{ t().common.showData }}</summary>
              <div class="overflow-x-auto">
                <table class="wl-table">
                  <thead>
                    <tr>
                      <th scope="col">{{ t().common.date }}</th>
                      <th scope="col" class="num">{{ t().dashboard.assets }}</th>
                      <th scope="col" class="num">{{ t().dashboard.liabilities }}</th>
                      <th scope="col" class="num">{{ t().nav.netWorth }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (s of snapshots(); track s.date) {
                      <tr>
                        <th scope="row" class="font-normal">{{ fmt.date(s.date) }}</th>
                        <td class="num">{{ fmt.money(s.assets, s.currency) }}</td>
                        <td class="num">{{ fmt.money(s.liabilities, s.currency) }}</td>
                        <td class="num font-semibold">{{ fmt.money(s.netWorth, s.currency) }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </details>
          </div>
        }
      </section>

      <section aria-labelledby="fx-title" class="mt-10">
        <h2 id="fx-title" class="text-xl font-semibold">{{ t().netWorth.fxTitle }}</h2>
        <p class="wl-hint mt-1 mb-3 max-w-3xl">{{ t().netWorth.fxHint }}</p>
        <div class="wl-panel p-5">
          @if (rates().length > 0) {
            <div class="overflow-x-auto">
              <table class="wl-table" aria-labelledby="fx-title">
                <thead>
                  <tr>
                    <th scope="col">{{ t().netWorth.fxPair }}</th>
                    <th scope="col" class="num">{{ t().netWorth.fxRateShort }}</th>
                    <th scope="col">{{ t().netWorth.fxDate }}</th>
                    <th scope="col">{{ t().netWorth.fxSource }}</th>
                    <th scope="col">
                      <span class="sr-only">{{ t().common.actions }}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  @for (r of rates(); track $index) {
                    <tr>
                      <th scope="row">1 {{ r.base }} = {{ r.quote }}</th>
                      <td class="num">{{ fmt.decimal(r.rate, 6) }}</td>
                      <td>{{ fmt.date(r.date) }}</td>
                      <td class="text-ink-2">
                        {{ r.source === "nbp" ? t().netWorth.fxNbp : t().netWorth.fxManual }}
                      </td>
                      <td class="text-right">
                        <button
                          type="button"
                          class="wl-icon-button"
                          [attr.aria-label]="
                            t().common.deleteNamed(r.base + '/' + r.quote + ' ' + r.date)
                          "
                          (click)="deleteRate($index)"
                        >
                          <svg lucideTrash2 [size]="17" aria-hidden="true"></svg>
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
          <form
            novalidate
            (submit)="addRate($event)"
            class="mt-4 grid items-start gap-4 sm:grid-cols-[8rem_1fr_1fr_auto]"
            [attr.aria-label]="t().netWorth.addRate"
          >
            <wl-select-field
              name="fxCurrency"
              [label]="t().netWorth.fxPair"
              [options]="foreignOptions()"
              [(value)]="rateCurrency"
            />
            <wl-text-field
              name="fxRate"
              inputmode="decimal"
              [label]="t().netWorth.fxRate(currency())"
              [(value)]="rateValue"
              [error]="rateError()"
            />
            <wl-text-field
              name="fxDate"
              type="date"
              [label]="t().netWorth.fxDate"
              [(value)]="rateDate"
            />
            <button type="submit" class="wl-button sm:mt-6">{{ t().netWorth.addRate }}</button>
          </form>
          <div class="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-4">
            <button
              type="button"
              class="wl-button-quiet"
              [disabled]="!prefs.nbp() || fetching()"
              (click)="fetchNbp()"
            >
              {{ t().netWorth.fetchNbp }}
            </button>
            @if (!prefs.nbp()) {
              <p class="wl-hint">
                {{ t().netWorth.fetchNbpOff }}
                <a
                  class="underline underline-offset-4"
                  [routerLink]="i18n.link('/settings')"
                  fragment="nbp"
                  >{{ t().nav.settings }}</a
                >
              </p>
            }
            <p role="status" class="wl-hint">{{ fxStatus() }}</p>
          </div>
        </div>
      </section>
    } @else {
      <p role="status" class="text-ink-2">{{ t().plan.loading }}</p>
    }

    <wl-dialog
      #assetDialog
      [title]="editingAsset() ? t().netWorth.editAsset : t().netWorth.addAsset"
      [closeLabel]="t().common.close"
    >
      <wl-asset-form
        #assetForm
        [people]="store.household()?.people ?? []"
        [defaultCurrency]="currency()"
        (saved)="saveAsset($event)"
        (cancelled)="assetDialog.close()"
      />
    </wl-dialog>
    <wl-dialog
      #debtDialog
      [title]="editingDebt() ? t().netWorth.editLiability : t().netWorth.addLiability"
      [closeLabel]="t().common.close"
    >
      <wl-liability-form
        #debtForm
        [assets]="store.household()?.accounts ?? []"
        [defaultCurrency]="currency()"
        [today]="store.today()"
        (saved)="saveLiability($event)"
        (cancelled)="debtDialog.close()"
      />
    </wl-dialog>
  `,
})
export class NetWorthPage {
  protected readonly store = inject(PlanStore);
  protected readonly i18n = inject(I18n);
  protected readonly fmt = inject(Format);
  protected readonly prefs = inject(Preferences);
  private readonly nbp = inject(NbpRates);
  private readonly confirm = inject(Confirm);
  private readonly chartTheme = inject(ChartTheme);
  protected readonly t = this.i18n.t;

  private readonly assetDialog = viewChild.required<Dialog>("assetDialog");
  private readonly debtDialog = viewChild.required<Dialog>("debtDialog");
  private readonly assetForm = viewChild.required<AssetForm>("assetForm");
  private readonly debtForm = viewChild.required<LiabilityForm>("debtForm");

  protected readonly editingAsset = signal(false);
  protected readonly editingDebt = signal(false);
  protected readonly status = signal("");
  protected readonly fxStatus = signal("");
  protected readonly fetching = signal(false);
  protected readonly rateCurrency = signal("");
  protected readonly rateValue = signal("");
  protected readonly rateDate = signal(this.store.today());
  protected readonly rateSubmitted = signal(false);

  protected readonly nw = this.store.netWorth;
  protected readonly currency = this.store.currency;

  protected readonly assetRows = computed(() => {
    const h = this.store.household();
    const nw = this.nw();
    if (!h || !nw) return [];
    return h.accounts.map((account, i) => ({ account, inBase: nw.accounts[i]?.inBase ?? null }));
  });

  protected readonly debtRows = computed(() => {
    const h = this.store.household();
    const nw = this.nw();
    if (!h || !nw) return [];
    const today = this.store.today();
    return h.liabilities.map((liability, i) => ({
      liability,
      balance: liabilityBalanceOn(liability, today),
      inBase: nw.debts[i]?.inBase ?? null,
      endsOn: liability.loan
        ? amortise({ ...liability.loan, currency: liability.currency }).lastDate
        : null,
    }));
  });

  protected readonly allocation = computed(() => {
    const nw = this.nw();
    if (!nw || nw.assets.isZero()) return [];
    const total = nw.assets.toNumber();
    return ASSET_KINDS.flatMap((kind) => {
      const amount = nw.byKind[kind];
      if (!amount || amount.isZero()) return [];
      return [{ kind, amount: amount.toNumber(), share: (amount.toNumber() / total) * 100 }];
    }).sort((a, b) => b.amount - a.amount);
  });

  protected readonly snapshots = computed(() => this.store.household()?.snapshots ?? []);
  protected readonly rates = computed(() =>
    [...(this.store.household()?.fxRates ?? [])].sort(
      (a, b) => b.date.localeCompare(a.date) || a.base.localeCompare(b.base),
    ),
  );

  protected readonly foreignOptions = computed(() => {
    const base = this.currency();
    const held = new Set<CurrencyCode>([
      ...(this.store.household()?.accounts.map((a) => a.currency) ?? []),
      ...(this.store.household()?.liabilities.map((l) => l.currency) ?? []),
    ]);
    const codes = [...CURRENCY_CODES].filter((c) => c !== base);
    codes.sort((a, b) => Number(held.has(b)) - Number(held.has(a)));
    return codes.map((c) => ({ value: c, label: c }));
  });

  protected readonly rateError = computed(() => {
    if (!this.rateSubmitted()) return null;
    const e = this.t().common.errors;
    const v = parseAmount(this.rateValue());
    if (!this.rateValue().trim()) return e.required;
    if (v === null) return e.number;
    if (Number(v) <= 0) return e.positive;
    return null;
  });

  protected readonly historyChart = computed(() => {
    const p = this.chartTheme.palette();
    const list = this.snapshots();
    const cur = this.currency();
    return lineChart(
      p,
      list.map((s) => this.fmt.date(s.date, "short")),
      [
        {
          name: this.t().nav.netWorth,
          data: list.map((s) => Number(s.netWorth)),
          color: p.accent,
          area: true,
          strong: true,
        },
      ],
      {
        axis: (v) => this.fmt.compactMoney(v, cur),
        value: (v) => this.fmt.money(v, cur, { whole: true }),
      },
    );
  });

  constructor() {
    this.rateCurrency.set(this.foreignOptions()[0]?.value ?? "EUR");
  }

  protected editAsset(account: Account | null): void {
    this.editingAsset.set(!!account);
    this.assetForm().reset(account);
    this.assetDialog().open();
  }

  protected saveAsset(account: Account): void {
    this.store.upsertAccount(account);
    this.assetDialog().close();
  }

  protected async deleteAsset(account: Account): Promise<void> {
    const c = this.t().common;
    if (await this.confirm.ask(c.delete, c.confirmDelete(account.name), c.delete)) {
      this.store.removeAccount(account.id);
    }
  }

  protected editLiability(liability: Liability | null): void {
    this.editingDebt.set(!!liability);
    this.debtForm().reset(liability);
    this.debtDialog().open();
  }

  protected saveLiability(liability: Liability): void {
    this.store.upsertLiability(liability);
    this.debtDialog().close();
  }

  protected async deleteLiability(liability: Liability): Promise<void> {
    const c = this.t().common;
    if (await this.confirm.ask(c.delete, c.confirmDelete(liability.name), c.delete)) {
      this.store.removeLiability(liability.id);
    }
  }

  protected snapshot(): void {
    this.store.takeSnapshot();
    this.status.set(this.t().netWorth.snapshotTaken);
  }

  protected addRate(event: Event): void {
    event.preventDefault();
    this.rateSubmitted.set(true);
    if (this.rateError()) return;
    const base = this.rateCurrency() as CurrencyCode;
    const rate = parseAmount(this.rateValue())!;
    const date = this.rateDate() || this.store.today();
    this.store.update((h) => ({
      ...h,
      fxRates: [
        ...h.fxRates.filter(
          (r) => !(r.base === base && r.quote === h.baseCurrency && r.date === date),
        ),
        { date, base, quote: h.baseCurrency, rate, source: "manual" },
      ],
    }));
    this.rateValue.set("");
    this.rateSubmitted.set(false);
  }

  protected deleteRate(index: number): void {
    const target = this.rates()[index];
    if (!target) return;
    this.store.update((h) => ({ ...h, fxRates: h.fxRates.filter((r) => r !== target) }));
  }

  protected async fetchNbp(): Promise<void> {
    const h = this.store.household();
    if (!h || !this.prefs.nbp()) return;
    const codes = new Set<CurrencyCode>([
      ...h.accounts.map((a) => a.currency),
      ...h.liabilities.map((l) => l.currency),
      h.baseCurrency,
    ]);
    codes.delete("PLN");
    this.fetching.set(true);
    this.fxStatus.set("");
    try {
      const fetched = await this.nbp.latest([...codes]);
      this.store.update((x) => ({
        ...x,
        fxRates: [
          ...x.fxRates.filter(
            (r) =>
              !fetched.some((f) => f.base === r.base && f.quote === r.quote && f.date === r.date),
          ),
          ...fetched,
        ],
      }));
      this.fxStatus.set(this.t().netWorth.fetchNbpDone(fetched.length));
    } catch {
      this.fxStatus.set(this.t().netWorth.fetchNbpFailed);
    } finally {
      this.fetching.set(false);
    }
  }
}
