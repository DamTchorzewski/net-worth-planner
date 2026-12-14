import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import {
  amortise,
  compareOverpaymentModes,
  type LoanParams,
  type Liability,
  liabilityBalanceOn,
  Money,
  type Schedule,
  type ScheduleRow,
  yearOf,
} from "@engine/index";
import { Format } from "../../core/format/format";
import { I18n } from "../../core/i18n/i18n";
import { PlanStore } from "../../core/state/plan.store";
import { Chart } from "../../shared/charts/chart";
import { ChartTheme } from "../../shared/charts/chart-theme";
import { lineChart } from "../../shared/charts/options";
import { parseAmount, SelectField, TextField } from "../../shared/ui/fields";
import { PageHeader } from "../../shared/ui/page-header";

type Every = "month" | "year" | "once";

/**
 * One loan at a time: where it stands today, its schedule by year, and an overpayment simulator that
 * compares "shorter term" with "lower instalment" before anything is saved to the plan.
 */
@Component({
  selector: "wl-loans-page",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHeader, Chart, TextField, SelectField, RouterLink],
  template: `
    <wl-page-header [title]="t().pages.loans.title" [lead]="t().pages.loans.lead" />

    @if (!store.household()) {
      <p role="status" class="text-ink-2">{{ t().plan.loading }}</p>
    } @else if (loans().length === 0) {
      <div class="wl-panel p-6">
        <p class="text-ink-2">{{ t().loans.noLoans }}</p>
        <a class="wl-button mt-4" [routerLink]="i18n.link('/net-worth')">{{
          t().loans.noLoansAction
        }}</a>
      </div>
    } @else if (current(); as c) {
      @if (loans().length > 1) {
        <div class="mb-6 max-w-sm">
          <wl-select-field
            name="loan"
            [label]="t().loans.choose"
            [options]="loanOptions()"
            [value]="c.liability.id"
            (valueChange)="selected.set($event)"
          />
        </div>
      }

      <section
        class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
        [attr.aria-label]="c.liability.name"
      >
        <div class="wl-panel p-5">
          <p class="wl-kpi-label">{{ t().loans.instalment }}</p>
          <p class="wl-kpi mt-1">{{ c.next ? fmt.money(c.next.payment) : "—" }}</p>
          @if (c.next) {
            <p class="wl-hint mt-1">
              {{ fmt.date(c.next.date) }} · {{ fmt.percent(c.next.annualRate, 2) }}
            </p>
          }
        </div>
        <div class="wl-panel p-5">
          <p class="wl-kpi-label">{{ t().loans.remaining }}</p>
          <p class="wl-kpi mt-1" data-testid="loan-remaining">{{ fmt.money(c.remaining) }}</p>
        </div>
        <div class="wl-panel p-5">
          <p class="wl-kpi-label">{{ t().loans.endDate }}</p>
          <p class="wl-kpi mt-1">{{ fmt.date(c.schedule.lastDate, "month") }}</p>
          <p class="wl-hint mt-1">{{ t().loans.monthsLeft(c.monthsLeft) }}</p>
        </div>
        <div class="wl-panel p-5">
          <p class="wl-kpi-label">{{ t().loans.totalInterest }}</p>
          <p class="wl-kpi mt-1">
            {{ fmt.money(c.schedule.totalInterest, undefined, { whole: true }) }}
          </p>
        </div>
      </section>

      <section aria-labelledby="simulator-title" class="mt-10">
        <h2 id="simulator-title" class="text-xl font-semibold">{{ t().loans.simulator }}</h2>
        <p class="wl-hint mt-1 mb-4 max-w-3xl">{{ t().loans.simulatorHint }}</p>
        <div class="grid gap-6 lg:grid-cols-[18rem_1fr]">
          <form
            class="wl-panel grid content-start gap-4 p-5"
            novalidate
            (submit)="$event.preventDefault()"
          >
            <wl-text-field
              name="overAmount"
              inputmode="decimal"
              [label]="t().loans.overAmount"
              [(value)]="amount"
              [error]="amountError()"
            />
            <wl-select-field
              name="overEvery"
              [label]="t().loans.overEvery"
              [options]="everyOptions()"
              [value]="every()"
              (valueChange)="every.set($any($event))"
            />
            <wl-text-field
              name="overFrom"
              inputmode="numeric"
              [label]="t().loans.overFrom"
              [hint]="fromHint()"
              [(value)]="fromMonth"
              [error]="fromError()"
            />
          </form>

          <div class="min-w-0">
            @if (comparison(); as cmp) {
              <div class="grid gap-4 md:grid-cols-2" aria-live="polite">
                @for (mode of modes; track mode) {
                  <div
                    class="wl-panel p-5"
                    [class.border-accent]="best() === mode"
                    [class.border-2]="best() === mode"
                  >
                    <div class="flex items-baseline justify-between gap-2">
                      <h3 class="text-lg font-semibold">{{ t().loans[mode] }}</h3>
                      @if (best() === mode) {
                        <span class="text-sm font-semibold text-accent">{{
                          t().loans.better
                        }}</span>
                      }
                    </div>
                    <dl class="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                      <dt class="text-ink-2">{{ t().loans.saved }}</dt>
                      <dd class="num text-right font-semibold text-positive">
                        {{ fmt.money(mode === "shorter" ? cmp.savedShorter : cmp.savedLower) }}
                      </dd>
                      <dt class="text-ink-2">{{ t().loans.ends }}</dt>
                      <dd class="num text-right">
                        {{ fmt.date(cmp[mode].lastDate, "month") }}
                      </dd>
                      <dt class="text-ink-2">{{ t().loans.sooner }}</dt>
                      <dd class="num text-right">
                        {{ t().loans.monthsSaved(cmp.base.months - cmp[mode].months) }}
                      </dd>
                      <dt class="text-ink-2">{{ t().loans.newInstalment }}</dt>
                      <dd class="num text-right">{{ instalmentAfter(cmp[mode]) }}</dd>
                    </dl>
                    <button
                      type="button"
                      class="wl-button-quiet mt-4 w-full justify-center"
                      (click)="save(mode)"
                    >
                      {{ t().loans.savePlan(t().loans[mode]) }}
                    </button>
                  </div>
                }
              </div>
              <p role="status" class="wl-hint mt-2">{{ status() }}</p>
              <div class="wl-panel mt-4 p-4">
                <wl-chart
                  [options]="chart()"
                  [label]="t().loans.chartLabel(c.liability.name)"
                  height="280px"
                />
              </div>
            } @else {
              <p class="wl-panel p-5 text-ink-2">{{ t().loans.noOverpayment }}</p>
            }
          </div>
        </div>
      </section>

      <section aria-labelledby="schedule-title" class="mt-10">
        <h2 id="schedule-title" class="mb-3 text-xl font-semibold">{{ t().loans.schedule }}</h2>
        <div class="wl-panel divide-y divide-line">
          @for (y of years(); track y.year) {
            <details (toggle)="toggleYear(y.year, $any($event.target).open)">
              <summary
                class="flex cursor-pointer flex-wrap items-baseline justify-between gap-2 px-5 py-3"
              >
                <span class="font-semibold">{{
                  t().loans.scheduleYear(y.year, y.rows.length)
                }}</span>
                <span class="num text-sm text-ink-2">
                  {{ t().loans.colInterest }}
                  {{ fmt.money(y.interest, undefined, { whole: true }) }} ·
                  {{ t().loans.colBalance }} {{ fmt.money(y.balance, undefined, { whole: true }) }}
                </span>
              </summary>
              @if (openYears().has(y.year)) {
                <div class="overflow-x-auto px-2 pb-3">
                  <table class="wl-table">
                    <thead>
                      <tr>
                        <th scope="col">#</th>
                        <th scope="col">{{ t().common.date }}</th>
                        <th scope="col" class="num">{{ t().loans.colRate }}</th>
                        <th scope="col" class="num">{{ t().loans.colPayment }}</th>
                        <th scope="col" class="num">{{ t().loans.colPrincipal }}</th>
                        <th scope="col" class="num">{{ t().loans.colInterest }}</th>
                        <th scope="col" class="num">{{ t().loans.colOverpayment }}</th>
                        <th scope="col" class="num">{{ t().loans.colBalance }}</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (r of y.rows; track r.month) {
                        <tr>
                          <th scope="row" class="font-normal">{{ r.month }}</th>
                          <td>{{ fmt.date(r.date, "short") }}</td>
                          <td class="num">{{ fmt.percent(r.annualRate, 2) }}</td>
                          <td class="num">{{ fmt.money(r.payment) }}</td>
                          <td class="num">{{ fmt.money(r.principal) }}</td>
                          <td class="num">{{ fmt.money(r.interest) }}</td>
                          <td class="num">
                            {{ r.overpayment.isZero() ? "—" : fmt.money(r.overpayment) }}
                          </td>
                          <td class="num">{{ fmt.money(r.balance) }}</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
            </details>
          }
        </div>
      </section>
    }
  `,
})
export class LoansPage {
  protected readonly store = inject(PlanStore);
  protected readonly i18n = inject(I18n);
  protected readonly fmt = inject(Format);
  private readonly chartTheme = inject(ChartTheme);
  protected readonly t = this.i18n.t;

  /** `?loan=<id>` from the Net worth page. */
  readonly loan = input<string>();
  protected readonly selected = signal<string | null>(null);
  protected readonly amount = signal("");
  protected readonly every = signal<Every>("month");
  protected readonly fromMonth = signal("");
  protected readonly status = signal("");
  protected readonly openYears = signal(new Set<number>());
  protected readonly modes = ["shorter", "lower"] as const;

  protected readonly loans = computed(
    () => this.store.household()?.liabilities.filter((l) => !!l.loan) ?? [],
  );
  protected readonly loanOptions = computed(() =>
    this.loans().map((l) => ({ value: l.id, label: l.name })),
  );

  protected readonly current = computed(() => {
    const list = this.loans();
    const wanted = this.selected() ?? this.loan();
    const liability = list.find((l) => l.id === wanted) ?? list[0];
    if (!liability?.loan) return null;
    const today = this.store.today();
    const schedule = amortise(this.params(liability));
    const next = schedule.rows.find((r) => r.date >= today) ?? null;
    return {
      liability,
      schedule,
      next,
      remaining: liabilityBalanceOn(liability, today),
      monthsLeft: schedule.rows.filter((r) => r.date >= today).length,
    };
  });

  private params(liability: Liability): LoanParams {
    return { ...liability.loan!, currency: liability.currency };
  }

  protected readonly everyOptions = computed(() => [
    { value: "month", label: this.t().loans.overMonthly },
    { value: "year", label: this.t().loans.overYearly },
    { value: "once", label: this.t().loans.overOnce },
  ]);

  /** The first instalment still ahead: the default start of an overpayment. */
  private readonly nextMonth = computed(() => this.current()?.next?.month ?? 1);
  protected readonly fromHint = computed(() => {
    const c = this.current();
    const month = this.startMonth();
    const row = c?.schedule.rows.find((r) => r.month === month);
    return row ? this.fmt.date(row.date, "month") : null;
  });
  private readonly startMonth = computed(() => {
    const typed = this.fromMonth().trim();
    return typed ? Number(typed) : this.nextMonth();
  });

  protected readonly amountError = computed(() => {
    const text = this.amount().trim();
    if (!text) return null;
    const v = parseAmount(text);
    const e = this.t().common.errors;
    if (v === null) return e.number;
    if (Number(v) <= 0) return e.positive;
    return null;
  });
  protected readonly fromError = computed(() => {
    const c = this.current();
    const m = this.startMonth();
    if (!c) return null;
    if (!Number.isInteger(m) || m < 1 || m > c.schedule.months) {
      return this.t().common.errors.range(1, c.schedule.months);
    }
    return null;
  });

  protected readonly comparison = computed(() => {
    const c = this.current();
    const value = parseAmount(this.amount());
    if (!c || !value || Number(value) <= 0 || this.fromError()) return null;
    const from = this.startMonth();
    const every = this.every();
    try {
      return compareOverpaymentModes(
        this.params(c.liability),
        every === "once"
          ? { overpayments: [{ month: from, amount: value }] }
          : { recurring: { amount: value, fromMonth: from, every: every === "year" ? 12 : 1 } },
      );
    } catch {
      return null;
    }
  });

  protected readonly best = computed(() => {
    const cmp = this.comparison();
    if (!cmp) return null;
    return cmp.savedShorter.compare(cmp.savedLower) >= 0 ? "shorter" : "lower";
  });

  protected instalmentAfter(schedule: Schedule): string {
    const from = this.startMonth();
    const row = schedule.rows.find((r) => r.month === from + 1);
    return row ? this.fmt.money(row.payment) : "—";
  }

  protected readonly chart = computed(() => {
    const cmp = this.comparison();
    const c = this.current();
    const p = this.chartTheme.palette();
    if (!cmp || !c) return {};
    const cur = c.liability.currency;
    const byYear = (s: Schedule) => {
      const map = new Map<number, number>();
      for (const r of s.rows) map.set(yearOf(r.date), r.balance.toNumber());
      return map;
    };
    const base = byYear(cmp.base);
    const shorter = byYear(cmp.shorter);
    const lower = byYear(cmp.lower);
    const years = [...base.keys()];
    const pick = (m: Map<number, number>) =>
      years.map((y) => m.get(y) ?? (y > Math.max(...m.keys()) ? 0 : null));
    return lineChart(
      p,
      years,
      [
        { name: this.t().loans.noOverpayment, data: pick(base), color: p.ink2, dashed: true },
        { name: this.t().loans.shorter, data: pick(shorter), color: p.scenarios[0], strong: true },
        { name: this.t().loans.lower, data: pick(lower), color: p.scenarios[1] },
      ],
      {
        axis: (v) => this.fmt.compactMoney(v, cur),
        value: (v) => this.fmt.money(v, cur, { whole: true }),
      },
    );
  });

  protected readonly years = computed(() => {
    const c = this.current();
    if (!c) return [];
    const groups = new Map<number, ScheduleRow[]>();
    for (const r of c.schedule.rows) {
      const y = yearOf(r.date);
      groups.set(y, [...(groups.get(y) ?? []), r]);
    }
    return [...groups].map(([year, rows]) => ({
      year,
      rows,
      interest: Money.sum(
        rows.map((r) => r.interest),
        c.liability.currency,
      ),
      balance: rows.at(-1)!.balance,
    }));
  });

  protected toggleYear(year: number, open: boolean): void {
    this.openYears.update((set) => {
      const next = new Set(set);
      if (open) next.add(year);
      else next.delete(year);
      return next;
    });
  }

  /** Writes the simulated overpayment into the plan (it replaces the loan's earlier overpayments). */
  protected save(mode: "shorter" | "lower"): void {
    const c = this.current();
    const value = parseAmount(this.amount());
    if (!c?.liability.loan || !value) return;
    const from = this.startMonth();
    const every = this.every();
    const loan = {
      ...c.liability.loan,
      overpayments: every === "once" ? [{ month: from, amount: value, mode }] : [],
      recurringOverpayment:
        every === "once"
          ? undefined
          : { amount: value, fromMonth: from, every: every === "year" ? 12 : 1, mode },
    };
    this.store.upsertLiability({ ...c.liability, loan });
    this.status.set(this.t().loans.saved_);
  }
}
