import { ChangeDetectionStrategy, Component, computed, inject, signal } from "@angular/core";
import {
  CdkMenu,
  CdkMenuItem,
  CdkMenuItemCheckbox,
  CdkMenuItemRadio,
  CdkMenuTrigger,
} from "@angular/cdk/menu";
import { RouterLink } from "@angular/router";
import { Check, ChevronDown, Plus } from "lucide";
import { Format } from "../../core/format/format";
import { I18n } from "../../core/i18n/i18n";
import { BASELINE, type PlanPath, PlanStore } from "../../core/state/plan.store";
import { Viewport } from "../../core/layout/viewport";
import { Simulation } from "../../core/simulation/simulation";
import { Chart } from "../../shared/charts/chart";
import { ChartTheme } from "../../shared/charts/chart-theme";
import { type ChartPin, lineChart, sankeyChart } from "../../shared/charts/options";
import { saveFile } from "../../shared/files/save-file";
import { Icon } from "../../shared/ui/icon";
import { PageHeader } from "../../shared/ui/page-header";
import { yearSankey } from "../cashflow/year-sankey";
import { PathCard, pathKicker, pathLabel } from "../scenarios/path-card";
import { pathsChart } from "../scenarios/paths-chart";
import { McSummary } from "../simulation/mc-summary";
import { pathsCsv } from "./paths-csv";

/**
 * Where the household stands today and where its paths lead. Wide screens: the paths switch, the
 * projection with the Monte Carlo panel beside it, then the year's flows and a card per path. Phones:
 * two figures as tiles, the paths as chips, the projection; Monte Carlo and the flows have their own tabs.
 */
@Component({
  selector: "wl-dashboard-page",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    Icon,
    PageHeader,
    Chart,
    RouterLink,
    McSummary,
    PathCard,
    CdkMenuTrigger,
    CdkMenu,
    CdkMenuItem,
    CdkMenuItemCheckbox,
    CdkMenuItemRadio,
  ],
  template: `
    <wl-page-header
      [title]="t().pages.dashboard.title"
      [lead]="t().pages.dashboard.lead"
      [hideOnPhone]="true"
    />

    <!-- Prerendered for a first visit (the sample plan); hidden before the first paint for people
         with their own plan (the wl-own-plan class from index.html), removed once the plan is read. -->
    @if (showBanner()) {
      <section
        aria-labelledby="sample-title"
        class="wl-sample-banner mb-6 rounded-panel border border-accent bg-accent-soft p-4 lg:mb-8 lg:p-5"
      >
        <h2 id="sample-title" class="font-semibold lg:text-lg">{{ t().plan.sampleTitle }}</h2>
        <p class="mt-1 max-w-3xl text-sm lg:text-base">{{ t().plan.sampleBody }}</p>
        <div class="mt-3 flex flex-wrap gap-2 lg:mt-4">
          <button
            type="button"
            class="wl-button max-lg:min-h-9 max-lg:text-sm"
            (click)="startEmpty()"
          >
            {{ t().plan.startEmpty }}
          </button>
          <button
            type="button"
            class="wl-button-quiet max-lg:min-h-9 max-lg:text-sm"
            (click)="store.keepSample()"
          >
            {{ t().plan.keepSample }}
          </button>
        </div>
      </section>
    }

    @if (store.status() === "error") {
      <p role="alert" class="wl-panel border-negative p-5 text-negative">
        {{ t().plan.loadError }} {{ store.error() }}
      </p>
    } @else if (!store.household()) {
      <p role="status" class="text-ink-2">{{ t().plan.loading }}</p>
    } @else {
      @if (empty()) {
        <section class="wl-panel p-8 text-center" aria-labelledby="empty-title">
          <h2 id="empty-title" class="text-2xl font-semibold">{{ t().dashboard.emptyTitle }}</h2>
          <p class="mx-auto mt-2 max-w-md text-ink-2">{{ t().dashboard.emptyBody }}</p>
          <a class="wl-button mt-6" [routerLink]="i18n.link('/net-worth')">{{
            t().dashboard.emptyAction
          }}</a>
        </section>
      } @else {
        @if (selProj(); as proj) {
          <!-- Phones: today's net worth and the target as two framed tiles. -->
          @if (store.netWorth(); as nw) {
            <dl class="mb-4 grid grid-cols-2 gap-3 lg:hidden" [attr.aria-label]="t().shell.summary">
              <div class="wl-tile" style="--tile: var(--wl-s1)">
                <dt class="text-xs text-ink-2">{{ t().shell.kpiNetWorth }}</dt>
                <dd class="num text-lg font-semibold" data-testid="tile-net-worth">
                  {{ fmt.money(nw.netWorth, undefined, { whole: true }) }}
                </dd>
              </div>
              <div class="wl-tile" style="--tile: var(--wl-s2)">
                <dt class="truncate text-xs text-ink-2">
                  {{ t().dashboard.tileGoal }}
                  @if (goal(); as g) {
                    · {{ g.name }}
                  }
                </dt>
                <dd class="num text-lg font-semibold">
                  @if (goal(); as g) {
                    {{ fmt.money(g.target, g.currency, { whole: true }) }}
                  } @else {
                    —
                  }
                </dd>
              </div>
            </dl>
          }

          <!-- The paths as one centred switch on wide screens, as chips in a sideways row on phones. -->
          <div class="mb-4 flex justify-center lg:mb-6">
            <div
              role="group"
              [attr.aria-label]="t().dashboard.scenarioSwitch"
              class="wl-switcher wl-switcher-lg wl-switcher-scroll"
            >
              @for (path of store.paths(); track path.id) {
                <button
                  type="button"
                  class="wl-switcher-item"
                  [class.is-selected]="path.id === store.selected()?.id"
                  [attr.aria-pressed]="path.id === store.selected()?.id"
                  [style.--swatch]="'var(--wl-s' + (path.slot + 1) + ')'"
                  (click)="store.selectPath(path.id)"
                >
                  <span class="wl-switcher-kicker" aria-hidden="true">
                    <span class="wl-swatch"></span>
                    {{ kicker(path) }}
                  </span>
                  <span>{{ pathName(path) }}</span>
                </button>
              }
              @if (store.canFork()) {
                <a class="wl-switcher-item" [routerLink]="i18n.link('/scenarios')">
                  <svg [wlIcon]="icons.Plus" [size]="16"></svg>
                  {{ t().dashboard.addPath }}
                </a>
              }
            </div>
          </div>

          <div
            class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_21rem]"
          >
            <section
              aria-labelledby="chart-title"
              class="min-w-0 lg:rounded-panel lg:border lg:border-line lg:bg-surface lg:p-5 lg:shadow-(--wl-shadow)"
            >
              <div class="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <h2 id="chart-title" class="font-semibold lg:text-lg">
                  {{
                    t().dashboard.chartRange(
                      proj.startYear,
                      proj.years.at(-1)?.year ?? proj.startYear
                    )
                  }}
                </h2>
                <div class="hidden gap-2 lg:flex">
                  <button
                    type="button"
                    class="wl-button-quiet min-h-9 text-sm"
                    [cdkMenuTriggerFor]="exportMenu"
                  >
                    {{ t().dashboard.exportMenu }}
                    <svg [wlIcon]="icons.ChevronDown" [size]="16"></svg>
                  </button>
                  <button
                    type="button"
                    class="wl-button-quiet min-h-9 text-sm"
                    [cdkMenuTriggerFor]="viewMenu"
                  >
                    {{ t().dashboard.viewMenu }}
                    <svg [wlIcon]="icons.ChevronDown" [size]="16"></svg>
                  </button>
                </div>
              </div>
              @if (proj.firstShortfallYear) {
                <p class="mb-1 text-sm font-semibold text-negative">
                  {{ t().dashboard.shortfall(proj.firstShortfallYear) }}
                </p>
              } @else {
                <p class="mb-1 text-sm text-positive">
                  {{ t().dashboard.noShortfall(proj.years.length) }}
                </p>
              }
              <wl-chart
                #projection
                [options]="chart()"
                [label]="chartLabel()"
                height="clamp(340px, 52vh, 520px)"
              />

              <ng-template #exportMenu>
                <div cdkMenu class="wl-menu">
                  <button
                    [cdkMenuItemDisabled]="!projection.ready()"
                    cdkMenuItem
                    class="wl-menu-item"
                    (cdkMenuItemTriggered)="exportSvg(projection.toSvg())"
                  >
                    {{ t().dashboard.exportSvg }}
                  </button>
                  <button cdkMenuItem class="wl-menu-item" (cdkMenuItemTriggered)="exportCsv()">
                    {{ t().dashboard.exportCsv }}
                  </button>
                </div>
              </ng-template>
              <ng-template #viewMenu>
                <div cdkMenu class="wl-menu">
                  @for (option of [false, true]; track option) {
                    <button
                      cdkMenuItemRadio
                      class="wl-menu-item"
                      [cdkMenuItemChecked]="real() === option"
                      (cdkMenuItemTriggered)="real.set(option)"
                    >
                      <svg [wlIcon]="icons.Check" [size]="16" class="wl-menu-check"></svg>
                      {{ option ? t().dashboard.viewReal : t().dashboard.viewNominal }}
                    </button>
                  }
                  <hr class="my-1 border-line" />
                  <button
                    cdkMenuItemCheckbox
                    class="wl-menu-item"
                    [cdkMenuItemChecked]="showBand()"
                    (cdkMenuItemTriggered)="showBand.set(!showBand())"
                  >
                    <svg [wlIcon]="icons.Check" [size]="16" class="wl-menu-check"></svg>
                    {{ t().dashboard.viewBand }}
                  </button>
                </div>
              </ng-template>

              <!-- The plan's milestones in figures: ten and twenty years on, and this year's savings. -->
              <dl
                class="mt-3 grid grid-cols-3 gap-2 border-t border-line pt-3 text-sm"
                data-testid="key-numbers"
                [attr.aria-label]="t().dashboard.keyNumbers"
              >
                @for (m of milestones(); track m.years) {
                  <div>
                    <dt class="text-xs text-ink-2">{{ t().dashboard.inYears(m.years) }}</dt>
                    <dd class="num font-semibold">
                      {{ fmt.compactMoney(m.nominal, store.currency()) }}
                    </dd>
                    <dd class="num text-xs text-ink-2">
                      {{ t().dashboard.realValue(fmt.compactMoney(m.real, store.currency())) }}
                    </dd>
                  </div>
                }
                @if (savingsRate(); as sr) {
                  <div [title]="t().dashboard.savingsRateHint">
                    <dt class="text-xs text-ink-2">{{ t().dashboard.savingsRate(sr.year) }}</dt>
                    <dd class="num font-semibold" [class.text-negative]="sr.rate < 0">
                      {{ fmt.percent(sr.rate, 0) }}
                    </dd>
                    <dd class="text-xs text-ink-2">{{ t().dashboard.savingsRateHint }}</dd>
                  </div>
                }
              </dl>

              <details class="mt-2">
                <summary class="cursor-pointer py-2 text-sm font-semibold">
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
            </section>

            <!-- Wide screens: the Monte Carlo panel; on a phone it is the Monte Carlo tab. -->
            <aside aria-labelledby="goal-title" class="wl-panel hidden flex-col gap-4 p-5 lg:flex">
              <h2 id="goal-title" class="text-lg font-semibold">{{ t().dashboard.mcTitle }}</h2>
              <wl-mc-summary layout="rows" class="flex-1" />
            </aside>
          </div>

          <!-- Wide screens: where the year's money goes, and a card per path. On a phone both are on
               the cash flow tab. -->
          <div class="mt-6 hidden gap-6 lg:grid xl:grid-cols-2">
            @if (flowYear(); as fy) {
              <section aria-labelledby="flow-title" class="wl-panel min-w-0 p-5">
                <div class="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                  <h2 id="flow-title" class="text-lg font-semibold">
                    {{ t().cashflow.yearTitle(fy.year) }}
                  </h2>
                  <a
                    class="text-sm underline decoration-line-strong underline-offset-4 hover:decoration-ink"
                    [routerLink]="i18n.link('/cashflow')"
                    >{{ t().nav.cashflow }}</a
                  >
                </div>
                @if (sankey().links.length > 0) {
                  <wl-chart
                    [options]="sankeyOptions()"
                    [label]="t().cashflow.sankeyLabel(fy.year)"
                    height="300px"
                  />
                  <details class="mt-2">
                    <summary class="cursor-pointer py-2 text-sm font-semibold">
                      {{ t().common.showData }}
                    </summary>
                    <table class="wl-table">
                      <thead>
                        <tr>
                          <th scope="col">{{ t().cashflow.from_ }}</th>
                          <th scope="col">{{ t().cashflow.to_ }}</th>
                          <th scope="col" class="num">{{ t().cashflow.amount }}</th>
                        </tr>
                      </thead>
                      <tbody>
                        @for (r of sankey().rows; track $index) {
                          <tr>
                            <td>{{ r.from }}</td>
                            <td>{{ r.to }}</td>
                            <td class="num">
                              {{ fmt.money(r.value, undefined, { whole: true }) }}
                            </td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </details>
                }
              </section>
            }
            <section
              aria-labelledby="paths-title"
              [attr.class]="flowYear() ? 'min-w-0' : 'min-w-0 xl:col-span-2'"
            >
              <h2 id="paths-title" class="sr-only">{{ t().dashboard.paths }}</h2>
              <div
                [attr.class]="
                  flowYear()
                    ? 'grid h-full gap-4 sm:grid-cols-2'
                    : 'grid h-full gap-4 sm:grid-cols-2 xl:grid-cols-4'
                "
              >
                @for (path of store.paths(); track path.id) {
                  <wl-path-card [path]="path" [selected]="path.id === store.selected()?.id" />
                }
              </div>
            </section>
          </div>

          <aside class="mt-6 text-sm text-ink-2" [attr.aria-label]="t().plan.assumptions">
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
        }
      }
    }
  `,
})
export class DashboardPage {
  protected readonly icons = { Check, ChevronDown, Plus };
  protected readonly store = inject(PlanStore);
  protected readonly i18n = inject(I18n);
  protected readonly fmt = inject(Format);
  private readonly chartTheme = inject(ChartTheme);
  private readonly sim = inject(Simulation);
  private readonly viewport = inject(Viewport);
  protected readonly t = this.i18n.t;

  /** The chart's view: nominal or today's money, the Monte Carlo range on or off. */
  protected readonly real = signal(false);
  protected readonly showBand = signal(true);

  /** The highlighted path (the baseline unless the person picked another). */
  protected readonly selProj = computed(
    () => this.store.selected()?.projection ?? this.store.projection(),
  );
  protected readonly selHousehold = computed(
    () => this.store.selected()?.household ?? this.store.household(),
  );

  protected pathName(p: PlanPath): string {
    return pathLabel(p, this.t().dashboard.baseline);
  }

  protected kicker(p: PlanPath): string {
    return pathKicker(p, p.id === this.store.selected()?.id, {
      selected: this.t().dashboard.selectedPath,
      base: this.t().dashboard.basePath,
      letter: this.t().scenarios.pathLetter,
    });
  }

  protected readonly showBanner = computed(() =>
    this.store.status() === "error" ? false : this.store.household() ? this.store.sample() : true,
  );

  protected readonly empty = computed(() => {
    const h = this.store.household();
    return !!h && h.accounts.length === 0 && h.liabilities.length === 0 && h.flows.length === 0;
  });

  protected readonly inflation = computed(() => this.selHousehold()?.assumptions.inflation ?? "0");

  protected readonly milestones = computed(() => {
    const proj = this.selProj();
    if (!proj) return [];
    return [10, 20]
      .map((n) => proj.years[n - 1])
      .filter((y) => !!y)
      .map((y) => ({
        years: y.year - proj.startYear + 1,
        nominal: y.netWorth.toNumber(),
        real: y.netWorthReal.toNumber(),
      }));
  });

  /** The share of this year's disposable income (after taxes and loan payments) that is kept. */
  protected readonly savingsRate = computed(() => {
    // The first full calendar year: a plan that starts in December would judge a single month.
    const proj = this.selProj();
    const startsInJanuary = this.selHousehold()?.startDate.slice(5, 7) === "01";
    const first = proj?.years[startsInJanuary ? 0 : 1] ?? proj?.years[0];
    if (!first) return null;
    const disposable = first.income.sub(first.taxes).sub(first.debtService);
    if (!disposable.isPositive()) return null;
    const kept = disposable.sub(first.expenses);
    return { year: first.year, rate: (kept.toNumber() / disposable.toNumber()) * 100 };
  });

  /** The first goal in the plan's currency and the first year the highlighted path reaches it. */
  protected readonly goal = computed(() => {
    const h = this.selHousehold();
    const proj = this.selProj();
    const g = h?.goals.find((x) => x.currency === h.baseCurrency);
    if (!g || !proj) return null;
    const target = Number(g.target);
    if (!(target > 0)) return null;
    const reached = proj.years.find((y) => y.netWorth.toNumber() >= target)?.year ?? null;
    return { name: g.name, target: g.target, currency: g.currency, reached };
  });

  /** Milestones pinned on the highlighted path: one-off events inside the plan and the goal reached. */
  protected readonly pins = computed<ChartPin[]>(() => {
    const h = this.selHousehold();
    const proj = this.selProj();
    if (!h || !proj) return [];
    const years = new Set(proj.years.map((y) => y.year));
    const pins: ChartPin[] = [...h.events]
      .sort((a, b) => a.date.localeCompare(b.date))
      .filter((e) => years.has(Number(e.date.slice(0, 4))))
      .map((e) => ({ x: Number(e.date.slice(0, 4)), label: e.name }));
    const g = this.goal();
    if (g?.reached) pins.push({ x: g.reached, label: this.t().dashboard.goalPin(g.name) });
    return pins.slice(0, 6);
  });

  /** The first full calendar year, as on the cash flow page. */
  protected readonly flowYear = computed(() => {
    const proj = this.selProj();
    if (!proj || proj.years.length === 0) return null;
    const startsInJanuary = this.selHousehold()?.startDate.slice(5, 7) === "01";
    return proj.years[startsInJanuary ? 0 : 1] ?? proj.years[0]!;
  });

  protected readonly sankey = computed(() => {
    const y = this.flowYear();
    const h = this.selHousehold();
    if (!y || !h) return { nodes: [], links: [], rows: [] };
    const c = this.t().cashflow;
    return yearSankey(
      y,
      h,
      this.chartTheme.palette(),
      c,
      (kind, category) => {
        const map = (kind === "income" ? c.incomeTypes : c.categories) as Record<string, string>;
        return map[category] ?? category;
      },
      {
        kindName: (kind) => this.t().kinds.asset[kind],
        mainAccountId: this.selProj()?.mainAccountId,
      },
      0.05,
    );
  });

  protected readonly sankeyOptions = computed(() => {
    const cur = this.store.currency();
    const { nodes, links } = this.sankey();
    return sankeyChart(this.chartTheme.palette(), nodes, links, (v) =>
      this.fmt.money(v, cur, { whole: true }),
    );
  });

  protected readonly chartLabel = computed(() => {
    const proj = this.selProj();
    if (!proj || proj.years.length === 0) return "";
    const first = proj.years[0]!;
    const last = proj.years.at(-1)!;
    const value = (y: typeof first) => (this.real() ? y.netWorthReal : y.netWorth);
    return this.t().dashboard.chartLabel(
      this.fmt.money(value(first), undefined, { whole: true }),
      this.fmt.money(value(last), undefined, { whole: true }),
      proj.years.length,
    );
  });

  /** The Monte Carlo P10–P90 range of the highlighted path, in today's money when the view asks. */
  private readonly band = computed(() => {
    const r = this.sim.latest();
    if (!r || !this.showBand()) return null;
    const { p10, p90 } = r.summary.bands;
    if (!this.real()) return { name: this.t().dashboard.mcBand, low: p10, high: p90 };
    const inflation = Number(this.inflation()) / 100;
    const deflate = (v: number, i: number) => v / (1 + inflation) ** (i + 1);
    return { name: this.t().dashboard.mcBand, low: p10.map(deflate), high: p90.map(deflate) };
  });

  protected readonly chart = computed(() => {
    const proj = this.selProj();
    const p = this.chartTheme.palette();
    const cur = this.store.currency();
    if (!proj) return {};
    const goal = this.selHousehold()?.goals.find((g) => g.currency === cur);
    const band = this.band();
    const real = this.real();
    const format = {
      axis: (v: number) => this.fmt.compactMoney(v, cur),
      value: (v: number) => this.fmt.money(v, cur, { whole: true }),
    };
    const markLine = goal
      ? { value: Number(goal.target), label: `${this.t().dashboard.goal}: ${goal.name}` }
      : null;
    if (this.store.paths().length > 1) {
      return pathsChart(
        this.store.paths(),
        this.store.selected()?.id ?? BASELINE,
        p,
        (x) => this.pathName(x),
        format,
        {
          pins: this.pins(),
          real,
          legend: !this.viewport.phone(),
          ...(markLine ? { markLine } : {}),
          ...(band ? { band } : {}),
        },
      );
    }
    const nominal = {
      name: this.t().dashboard.nominal,
      data: proj.years.map((y) => y.netWorth.toNumber()),
    };
    const today = {
      name: this.t().dashboard.real,
      data: proj.years.map((y) => y.netWorthReal.toNumber()),
    };
    const [strong, quiet] = real ? [today, nominal] : [nominal, today];
    return lineChart(
      p,
      proj.years.map((y) => y.year),
      [
        { ...strong, color: p.scenarios[0], area: true, strong: true, slot: 0 },
        { ...quiet, color: p.ink2, dashed: true },
      ],
      format,
      {
        pins: this.pins(),
        ...(markLine ? { markLine: { ...markLine, color: p.ink2 } } : {}),
        ...(band ? { band: { ...band, color: p.scenarios[0] } } : {}),
      },
    );
  });

  protected exportSvg(svg: string | null): void {
    if (svg) saveFile(`${this.t().dashboard.exportFile}.svg`, svg, "image/svg+xml");
  }

  protected exportCsv(): void {
    const csv = pathsCsv(this.store.paths(), (p) => this.pathName(p), {
      year: this.t().common.year,
      real: this.t().dashboard.real,
    });
    if (csv) saveFile(`${this.t().dashboard.exportFile}.csv`, csv, "text/csv");
  }

  protected startEmpty(): void {
    this.store.reset("empty");
  }
}
