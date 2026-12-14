import { ChangeDetectionStrategy, Component, computed, inject } from "@angular/core";
import { RouterLink } from "@angular/router";
import { Format } from "../../core/format/format";
import { I18n } from "../../core/i18n/i18n";
import { PlanStore } from "../../core/state/plan.store";
import { Chart } from "../../shared/charts/chart";
import { ChartTheme } from "../../shared/charts/chart-theme";
import { lineChart } from "../../shared/charts/options";
import { PageHeader } from "../../shared/ui/page-header";

/** Where the household stands today and where the deterministic plan takes it. */
@Component({
  selector: "wl-dashboard-page",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHeader, Chart, RouterLink],
  template: `
    <wl-page-header [title]="t().pages.dashboard.title" [lead]="t().pages.dashboard.lead" />

    @if (store.status() === "error") {
      <p role="alert" class="wl-panel border-negative p-5 text-negative">
        {{ t().plan.loadError }} {{ store.error() }}
      </p>
    } @else if (!store.household()) {
      <p role="status" class="text-ink-2">{{ t().plan.loading }}</p>
    } @else {
      @if (store.sample()) {
        <section
          aria-labelledby="sample-title"
          class="mb-8 rounded-panel border border-accent bg-accent-soft p-5"
        >
          <h2 id="sample-title" class="text-lg font-semibold">{{ t().plan.sampleTitle }}</h2>
          <p class="mt-1 max-w-3xl">{{ t().plan.sampleBody }}</p>
          <div class="mt-4 flex flex-wrap gap-2">
            <button type="button" class="wl-button" (click)="startEmpty()">
              {{ t().plan.startEmpty }}
            </button>
            <button type="button" class="wl-button-quiet" (click)="store.keepSample()">
              {{ t().plan.keepSample }}
            </button>
          </div>
        </section>
      }

      @if (empty()) {
        <section class="wl-panel p-8 text-center" aria-labelledby="empty-title">
          <h2 id="empty-title" class="text-2xl font-semibold">{{ t().dashboard.emptyTitle }}</h2>
          <p class="mx-auto mt-2 max-w-md text-ink-2">{{ t().dashboard.emptyBody }}</p>
          <a class="wl-button mt-6" [routerLink]="i18n.link('/net-worth')">{{
            t().dashboard.emptyAction
          }}</a>
        </section>
      } @else {
        @if (store.netWorth(); as nw) {
          <section
            class="grid gap-4 md:grid-cols-2 xl:grid-cols-4"
            [attr.aria-label]="t().dashboard.summary"
          >
            <div class="wl-panel p-5 md:col-span-2 xl:col-span-1">
              <p class="wl-kpi-label">{{ t().dashboard.netWorthToday }}</p>
              <p class="wl-kpi mt-1 text-3xl" data-testid="net-worth">
                {{ fmt.money(nw.netWorth, undefined, { whole: true }) }}
              </p>
              <p class="wl-hint num mt-2">
                {{ t().dashboard.assets }} {{ fmt.money(nw.assets, undefined, { whole: true }) }} ·
                {{ t().dashboard.liabilities }}
                {{ fmt.money(nw.liabilities, undefined, { whole: true }) }}
              </p>
            </div>
            @for (m of milestones(); track m.years) {
              <div class="wl-panel p-5">
                <p class="wl-kpi-label">{{ t().dashboard.inYears(m.years) }}</p>
                <p class="wl-kpi mt-1">{{ fmt.money(m.nominal, undefined, { whole: true }) }}</p>
                <p class="wl-hint mt-2">
                  {{ t().dashboard.realValue(fmt.money(m.real, undefined, { whole: true })) }}
                </p>
              </div>
            }
            @if (savingsRate(); as s) {
              <div class="wl-panel p-5">
                <p class="wl-kpi-label">{{ t().dashboard.savingsRate(s.year) }}</p>
                <p class="wl-kpi mt-1" [class.text-negative]="s.rate < 0">
                  {{ fmt.percent(s.rate, 0) }}
                </p>
                <p class="wl-hint mt-2">{{ t().dashboard.savingsRateHint }}</p>
              </div>
            }
          </section>
        }

        @if (store.projection(); as proj) {
          <section aria-labelledby="chart-title" class="mt-8">
            <div class="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="chart-title" class="text-xl font-semibold">{{ t().dashboard.chartTitle }}</h2>
              @if (proj.firstShortfallYear) {
                <p class="font-semibold text-negative">
                  {{ t().dashboard.shortfall(proj.firstShortfallYear) }}
                </p>
              } @else {
                <p class="text-positive">{{ t().dashboard.noShortfall(proj.years.length) }}</p>
              }
            </div>
            <div class="wl-panel p-4">
              <wl-chart [options]="chart()" [label]="chartLabel()" height="360px" />
              <details class="mt-2">
                <summary class="cursor-pointer py-2 font-semibold">
                  {{ t().common.showData }}
                </summary>
                <div class="max-h-[28rem] overflow-auto">
                  <table class="wl-table">
                    <thead class="sticky top-0 bg-surface">
                      <tr>
                        <th scope="col">{{ t().common.year }}</th>
                        <th scope="col" class="num">{{ t().dashboard.income }}</th>
                        <th scope="col" class="num">{{ t().dashboard.spending }}</th>
                        <th scope="col" class="num">{{ t().dashboard.netCashFlow }}</th>
                        <th scope="col" class="num">{{ t().dashboard.assets }}</th>
                        <th scope="col" class="num">{{ t().dashboard.liabilities }}</th>
                        <th scope="col" class="num">{{ t().dashboard.nominal }}</th>
                        <th scope="col" class="num">{{ t().dashboard.real }}</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (y of proj.years; track y.year) {
                        <tr [class.text-negative]="y.shortfall">
                          <th scope="row" class="font-normal">{{ y.year }}</th>
                          <td class="num">{{ fmt.money(y.income, undefined, { whole: true }) }}</td>
                          <td class="num">
                            {{
                              fmt.money(y.expenses.add(y.taxes).add(y.debtService), undefined, {
                                whole: true,
                              })
                            }}
                          </td>
                          <td class="num">
                            {{ fmt.money(y.netCashFlow, undefined, { whole: true, signed: true }) }}
                          </td>
                          <td class="num">{{ fmt.money(y.assets, undefined, { whole: true }) }}</td>
                          <td class="num">
                            {{ fmt.money(y.liabilities, undefined, { whole: true }) }}
                          </td>
                          <td class="num font-semibold">
                            {{ fmt.money(y.netWorth, undefined, { whole: true }) }}
                          </td>
                          <td class="num">
                            {{ fmt.money(y.netWorthReal, undefined, { whole: true }) }}
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              </details>
            </div>
            <aside class="mt-4 text-sm text-ink-2" [attr.aria-label]="t().plan.assumptions">
              <p>
                <span class="font-semibold text-ink">{{ t().plan.assumptions }}:</span>
                {{ t().plan.inflation }} {{ fmt.percent(inflation()) }} · {{ t().plan.horizon }}
                {{ t().plan.horizonYears(proj.years.length) }}.
                {{ t().plan.assumptionsNote }}
                <a class="underline underline-offset-4" [routerLink]="i18n.link('/settings')">{{
                  t().nav.settings
                }}</a>
              </p>
            </aside>
          </section>
        }
      }
    }
  `,
})
export class DashboardPage {
  protected readonly store = inject(PlanStore);
  protected readonly i18n = inject(I18n);
  protected readonly fmt = inject(Format);
  private readonly chartTheme = inject(ChartTheme);
  protected readonly t = this.i18n.t;

  protected readonly empty = computed(() => {
    const h = this.store.household();
    return !!h && h.accounts.length === 0 && h.liabilities.length === 0 && h.flows.length === 0;
  });

  protected readonly inflation = computed(
    () => this.store.household()?.assumptions.inflation ?? "0",
  );

  protected readonly milestones = computed(() => {
    const proj = this.store.projection();
    if (!proj) return [];
    return [10, 20]
      .map((n) => proj.years[n - 1])
      .filter((y) => !!y)
      .map((y) => ({
        years: y.year - proj.startYear + 1,
        nominal: y.netWorth,
        real: y.netWorthReal,
      }));
  });

  /** The share of this year's disposable income (after taxes and loan payments) that is kept. */
  protected readonly savingsRate = computed(() => {
    // The first full calendar year: a plan that starts in December would judge a single month.
    const proj = this.store.projection();
    const startsInJanuary = this.store.household()?.startDate.slice(5, 7) === "01";
    const first = proj?.years[startsInJanuary ? 0 : 1] ?? proj?.years[0];
    if (!first) return null;
    const disposable = first.income.sub(first.taxes).sub(first.debtService);
    if (!disposable.isPositive()) return null;
    const kept = disposable.sub(first.expenses);
    return { year: first.year, rate: (kept.toNumber() / disposable.toNumber()) * 100 };
  });

  protected readonly chartLabel = computed(() => {
    const proj = this.store.projection();
    if (!proj || proj.years.length === 0) return "";
    const first = proj.years[0]!;
    const last = proj.years.at(-1)!;
    return this.t().dashboard.chartLabel(
      this.fmt.money(first.netWorth, undefined, { whole: true }),
      this.fmt.money(last.netWorth, undefined, { whole: true }),
      proj.years.length,
    );
  });

  protected readonly chart = computed(() => {
    const proj = this.store.projection();
    const p = this.chartTheme.palette();
    const cur = this.store.currency();
    if (!proj) return {};
    const goal = this.store.household()?.goals.find((g) => g.currency === cur);
    return lineChart(
      p,
      proj.years.map((y) => y.year),
      [
        {
          name: this.t().dashboard.nominal,
          data: proj.years.map((y) => y.netWorth.toNumber()),
          color: p.accent,
          area: true,
          strong: true,
        },
        {
          name: this.t().dashboard.real,
          data: proj.years.map((y) => y.netWorthReal.toNumber()),
          color: p.scenarios[1],
          dashed: true,
        },
      ],
      {
        axis: (v) => this.fmt.compactMoney(v, cur),
        value: (v) => this.fmt.money(v, cur, { whole: true }),
      },
      goal
        ? {
            markLine: {
              value: Number(goal.target),
              label: `${this.t().dashboard.goal}: ${goal.name}`,
              color: p.warning,
            },
          }
        : {},
    );
  });

  protected startEmpty(): void {
    this.store.reset("empty");
  }
}
