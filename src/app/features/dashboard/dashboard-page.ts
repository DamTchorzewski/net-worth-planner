import { ChangeDetectionStrategy, Component, computed, inject } from "@angular/core";
import { RouterLink } from "@angular/router";
import { Format } from "../../core/format/format";
import { I18n } from "../../core/i18n/i18n";
import { BASELINE, type PlanPath, PlanStore } from "../../core/state/plan.store";
import { pathsChart } from "../scenarios/paths-chart";
import { Chart } from "../../shared/charts/chart";
import { ChartTheme } from "../../shared/charts/chart-theme";
import { OctagonAlert, Plus, ShieldCheck, TriangleAlert } from "lucide";
import { Icon } from "../../shared/ui/icon";
import { Simulation } from "../../core/simulation/simulation";
import { type ChartPin, lineChart, sankeyChart } from "../../shared/charts/options";
import { Ring } from "../../shared/ui/ring";
import { yearSankey } from "../cashflow/year-sankey";
import { PageHeader } from "../../shared/ui/page-header";

/** Where the household stands today and where the deterministic plan takes it. */
@Component({
  selector: "wl-dashboard-page",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, PageHeader, Chart, RouterLink, Ring],
  template: `
    <wl-page-header [title]="t().pages.dashboard.title" [lead]="t().pages.dashboard.lead" />

    <!-- Prerendered for a first visit (the sample plan); hidden before the first paint for people
         with their own plan (the wl-own-plan class from index.html), removed once the plan is read. -->
    @if (showBanner()) {
      <section
        aria-labelledby="sample-title"
        class="wl-sample-banner mb-8 rounded-panel border border-accent bg-accent-soft p-5"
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
          <!-- The paths as one centred switch: a coloured kicker over each name, as in the concept. -->
          <div class="mb-6 flex justify-center">
            <div
              role="group"
              [attr.aria-label]="t().dashboard.scenarioSwitch"
              class="wl-switcher wl-switcher-lg"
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
                    {{
                      path.id === store.selected()?.id
                        ? t().dashboard.selectedPath
                        : path.slot === 0
                          ? t().dashboard.basePath
                          : t().scenarios.pathLetter("ABC"[path.slot - 1] ?? "")
                    }}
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

          <div class="grid gap-6 xl:grid-cols-[minmax(0,1fr)_21rem]">
            <section aria-labelledby="chart-title" class="wl-panel min-w-0 p-5">
              <div class="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="chart-title" class="text-lg font-semibold">
                  {{
                    t().dashboard.chartRange(
                      proj.startYear,
                      proj.years.at(-1)?.year ?? proj.startYear
                    )
                  }}
                </h2>
                @if (proj.firstShortfallYear) {
                  <p class="text-sm font-semibold text-negative">
                    {{ t().dashboard.shortfall(proj.firstShortfallYear) }}
                  </p>
                } @else {
                  <p class="text-sm text-positive">
                    {{ t().dashboard.noShortfall(proj.years.length) }}
                  </p>
                }
              </div>
              <wl-chart
                [options]="chart()"
                [label]="chartLabel()"
                height="clamp(320px, 52vh, 520px)"
              />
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

            <aside aria-labelledby="goal-title" class="wl-panel flex flex-col gap-5 p-5">
              <h2 id="goal-title" class="text-lg font-semibold">{{ t().dashboard.mcTitle }}</h2>
              @if (mc(); as m) {
                <wl-ring
                  [progress]="m.chance"
                  [value]="fmt.percent(m.chance * 100, 0)"
                  [caption]="m.goalName ?? t().dashboard.mcLasts"
                  [label]="
                    m.goalName
                      ? t().dashboard.mcRingGoal(
                          fmt.percent(m.chance * 100, 0),
                          m.goalName,
                          m.goalYear!
                        )
                      : t().dashboard.mcRingLasts(fmt.percent(m.chance * 100, 0))
                  "
                />
              } @else {
                <div
                  class="grid size-44 place-items-center self-center rounded-full border-[9px] border-line"
                >
                  <p role="status" class="max-w-28 text-center text-xs text-ink-2">
                    {{ t().dashboard.mcPending }}
                  </p>
                </div>
              }
              @if (goal(); as g) {
                <p class="-mt-2 text-center text-sm text-ink-2" data-testid="goal-progress">
                  {{ t().dashboard.goalRing(fmt.percent(g.progress * 100, 0), g.name) }}:
                  {{ fmt.money(g.target, g.currency, { whole: true }) }} ·
                  {{
                    g.reached ? t().dashboard.goalReached(g.reached) : t().dashboard.goalNotReached
                  }}
                </p>
              } @else {
                <p class="-mt-2 text-center text-sm text-ink-2">{{ t().dashboard.noGoal }}</p>
              }

              <div>
                <h3 class="sr-only">{{ t().dashboard.keyNumbers }}</h3>
                <dl class="divide-y divide-line text-sm" data-testid="key-numbers">
                  @if (store.netWorth(); as nw) {
                    <div class="flex items-baseline justify-between gap-3 py-2">
                      <dt class="text-ink-2">{{ t().dashboard.netWorthToday }}</dt>
                      <dd class="num font-semibold" data-testid="net-worth">
                        {{ fmt.money(nw.netWorth, undefined, { whole: true }) }}
                      </dd>
                    </div>
                  }
                  @for (m of milestones(); track m.years) {
                    <div class="flex items-baseline justify-between gap-3 py-2">
                      <dt class="whitespace-nowrap text-ink-2">
                        {{ t().dashboard.inYears(m.years) }}
                      </dt>
                      <dd class="text-right">
                        <span class="num block font-semibold">{{
                          fmt.money(m.nominal, undefined, { whole: true })
                        }}</span>
                        <span class="num block text-xs text-ink-2">{{
                          t().dashboard.realValue(fmt.money(m.real, undefined, { whole: true }))
                        }}</span>
                      </dd>
                    </div>
                  }
                  @if (savingsRate(); as sr) {
                    <div class="flex items-baseline justify-between gap-3 py-2">
                      <dt class="text-ink-2">
                        {{ t().dashboard.savingsRate(sr.year) }}
                        <span class="block text-xs">{{ t().dashboard.savingsRateHint }}</span>
                      </dt>
                      <dd class="num font-semibold" [class.text-negative]="sr.rate < 0">
                        {{ fmt.percent(sr.rate, 0) }}
                      </dd>
                    </div>
                  }
                  @if (mc(); as m) {
                    @if (m.goalName) {
                      <div class="flex items-baseline justify-between gap-3 py-2">
                        <dt class="text-ink-2">{{ t().dashboard.mcLasts }}</dt>
                        <dd class="num font-semibold">{{ fmt.percent(m.success * 100, 0) }}</dd>
                      </div>
                    }
                    <div class="flex items-baseline justify-between gap-3 py-2">
                      <dt class="text-ink-2">{{ t().dashboard.mcMedian(m.endYear) }}</dt>
                      <dd class="num font-semibold">
                        {{ fmt.money(m.endMedian, undefined, { whole: true }) }}
                      </dd>
                    </div>
                    <div class="flex items-baseline justify-between gap-3 py-2">
                      <dt class="text-ink-2">{{ t().dashboard.mcWorst10 }}</dt>
                      <dd class="num font-semibold" [class.text-negative]="m.endP10 < 0">
                        {{ fmt.money(m.endP10, undefined, { whole: true }) }}
                      </dd>
                    </div>
                  }
                </dl>
              </div>

              <div class="mt-auto border-t border-line pt-4">
                <h3 class="font-semibold">{{ t().dashboard.stressTitle }}</h3>
                @if (stress(); as list) {
                  <ul class="mt-2 divide-y divide-line text-sm" data-testid="stress-verdicts">
                    @for (r of list; track r.id) {
                      <li class="flex items-center justify-between gap-3 py-2">
                        <span>{{ t().simulation.stress[r.id].name }}</span>
                        <span
                          class="flex shrink-0 items-center gap-1.5 font-semibold"
                          [class.text-positive]="r.verdict === 'safe'"
                          [class.text-warning]="r.verdict === 'caution'"
                          [class.text-negative]="r.verdict === 'at-risk'"
                          [title]="t().simulation.stressHolds(fmt.percent(r.success * 100, 0))"
                        >
                          @switch (r.verdict) {
                            @case ("safe") {
                              <svg [wlIcon]="icons.ShieldCheck" [size]="16"></svg>
                            }
                            @case ("caution") {
                              <svg [wlIcon]="icons.TriangleAlert" [size]="16"></svg>
                            }
                            @default {
                              <svg [wlIcon]="icons.OctagonAlert" [size]="16"></svg>
                            }
                          }
                          {{ t().simulation.verdicts[r.verdict] }}
                          <span class="num font-normal text-ink-2">{{
                            fmt.percent(r.success * 100, 0)
                          }}</span>
                        </span>
                      </li>
                    }
                  </ul>
                } @else {
                  <p class="mt-1 text-sm text-ink-2">{{ t().dashboard.stressBody }}</p>
                }
                <a
                  class="wl-button wl-button-hero mt-4 w-full justify-center"
                  [routerLink]="i18n.link('/simulation')"
                  >{{ t().dashboard.stressAction }}</a
                >
              </div>
            </aside>
          </div>

          <!-- Where the money goes, next to the paths (two columns on wide screens). -->
          <div class="mt-6 grid gap-6 xl:grid-cols-2">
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
                  <article
                    class="wl-path-card"
                    [class.is-selected]="path.id === store.selected()?.id"
                    [style.--path]="'var(--wl-s' + (path.slot + 1) + ')'"
                    [attr.aria-labelledby]="'path-' + path.id"
                  >
                    <h3 [id]="'path-' + path.id" class="flex items-center gap-2 font-semibold">
                      <svg width="22" height="8" aria-hidden="true" class="shrink-0">
                        <line
                          x1="1"
                          y1="4"
                          x2="21"
                          y2="4"
                          [attr.stroke]="'var(--wl-s' + (path.slot + 1) + ')'"
                          stroke-width="3"
                          stroke-linecap="round"
                          [attr.stroke-dasharray]="dash(path.slot)"
                        />
                      </svg>
                      {{ pathName(path) }}
                    </h3>
                    @if (path.note) {
                      <p class="mt-1 text-sm text-ink-2">{{ path.note }}</p>
                    }
                    @if (path.projection.years.at(-1); as last) {
                      <p class="mt-3 text-sm text-ink-2">{{ t().dashboard.endValue(last.year) }}</p>
                      <p class="num text-2xl font-semibold tracking-tight">
                        {{ fmt.money(last.netWorth, undefined, { whole: true }) }}
                      </p>
                    }
                    @if (path.comparison; as c) {
                      <p
                        class="num mt-1 text-sm"
                        [class.text-positive]="c.end.difference > 0"
                        [class.text-negative]="c.end.difference < 0"
                      >
                        {{ fmt.money(c.end.difference, undefined, { whole: true, signed: true }) }}
                        {{ t().scenarios.vsBaseline }}
                      </p>
                    } @else if (pins().length > 0 && path.id === store.selected()?.id) {
                      <ul class="mt-4 flex flex-wrap gap-2">
                        @for (pin of pins(); track pin.label) {
                          <li class="wl-chip">{{ pin.label }} ({{ pin.x }})</li>
                        }
                      </ul>
                    }
                  </article>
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
  protected readonly icons = { OctagonAlert, Plus, ShieldCheck, TriangleAlert };
  protected readonly store = inject(PlanStore);
  protected readonly i18n = inject(I18n);
  protected readonly fmt = inject(Format);
  private readonly chartTheme = inject(ChartTheme);
  private readonly sim = inject(Simulation);
  protected readonly t = this.i18n.t;

  /** The quick Monte Carlo run of the highlighted path, once it has finished. */
  protected readonly mc = computed(() => {
    const r = this.sim.current();
    if (!r) return null;
    const s = r.summary;
    const h = this.selHousehold();
    const g = h?.goals.find((x) => x.currency === h.baseCurrency);
    const goalOn = s.goal !== null && !!g;
    return {
      chance: goalOn ? s.goal! : s.success,
      success: s.success,
      goalName: goalOn ? g.name : null,
      goalYear: goalOn ? Number(g.date.slice(0, 4)) : null,
      endYear: s.years.at(-1) ?? 0,
      endMedian: s.endMedian,
      endP10: s.endP10,
      bands: s.bands,
    };
  });

  protected readonly stress = computed(() => this.sim.current()?.stress ?? null);

  /** The highlighted path (the baseline unless the person picked another). */
  protected readonly selProj = computed(
    () => this.store.selected()?.projection ?? this.store.projection(),
  );
  protected readonly selHousehold = computed(
    () => this.store.selected()?.household ?? this.store.household(),
  );

  protected pathName(p: PlanPath): string {
    return p.scenario ? p.name : this.t().dashboard.baseline;
  }

  protected dash(slot: number): string | null {
    return ["", "6 4", "2 4", "8 4 2 4"][slot] || null;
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
        nominal: y.netWorth,
        real: y.netWorthReal,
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

  /** The first goal in the plan's currency: progress today and the first year the plan reaches it. */
  protected readonly goal = computed(() => {
    const h = this.selHousehold();
    const nw = this.store.netWorth();
    const proj = this.selProj();
    const g = h?.goals.find((x) => x.currency === h.baseCurrency);
    if (!g || !nw || !proj) return null;
    const target = Number(g.target);
    if (!(target > 0)) return null;
    const reached = proj.years.find((y) => y.netWorth.toNumber() >= target)?.year ?? null;
    return {
      name: g.name,
      target: g.target,
      currency: g.currency,
      progress: Math.max(0, nw.netWorth.toNumber() / target),
      reached,
    };
  });

  /** Milestones pinned on the baseline: one-off events inside the plan and the goal reached. */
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
    return this.t().dashboard.chartLabel(
      this.fmt.money(first.netWorth, undefined, { whole: true }),
      this.fmt.money(last.netWorth, undefined, { whole: true }),
      proj.years.length,
    );
  });

  protected readonly chart = computed(() => {
    const proj = this.selProj();
    const p = this.chartTheme.palette();
    const cur = this.store.currency();
    if (!proj) return {};
    const goal = this.selHousehold()?.goals.find((g) => g.currency === cur);
    const m = this.mc();
    const band = m
      ? { name: this.t().dashboard.mcBand, low: m.bands.p10, high: m.bands.p90 }
      : null;
    const format = {
      axis: (v: number) => this.fmt.compactMoney(v, cur),
      value: (v: number) => this.fmt.money(v, cur, { whole: true }),
    };
    if (this.store.paths().length > 1) {
      return pathsChart(
        this.store.paths(),
        this.store.selected()?.id ?? BASELINE,
        p,
        (x) => this.pathName(x),
        format,
        {
          pins: this.pins(),
          ...(goal
            ? {
                markLine: {
                  value: Number(goal.target),
                  label: `${this.t().dashboard.goal}: ${goal.name}`,
                },
              }
            : {}),
          ...(band ? { band } : {}),
        },
      );
    }
    return lineChart(
      p,
      proj.years.map((y) => y.year),
      [
        {
          name: this.t().dashboard.nominal,
          data: proj.years.map((y) => y.netWorth.toNumber()),
          color: p.scenarios[0],
          area: true,
          strong: true,
          slot: 0,
        },
        {
          name: this.t().dashboard.real,
          data: proj.years.map((y) => y.netWorthReal.toNumber()),
          color: p.ink2,
          dashed: true,
        },
      ],
      {
        axis: (v) => this.fmt.compactMoney(v, cur),
        value: (v) => this.fmt.money(v, cur, { whole: true }),
      },
      {
        pins: this.pins(),
        ...(goal
          ? {
              markLine: {
                value: Number(goal.target),
                label: `${this.t().dashboard.goal}: ${goal.name}`,
                color: p.ink2,
              },
            }
          : {}),
        ...(band ? { band: { ...band, color: p.scenarios[0] } } : {}),
      },
    );
  });

  protected startEmpty(): void {
    this.store.reset("empty");
  }
}
