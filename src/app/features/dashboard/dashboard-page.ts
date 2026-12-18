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
import type { AssetKind } from "@engine/index";
import { Format } from "../../core/format/format";
import { I18n } from "../../core/i18n/i18n";
import { BASELINE, type PlanPath, PlanStore } from "../../core/state/plan.store";
import { Viewport } from "../../core/layout/viewport";
import { Simulation } from "../../core/simulation/simulation";
import { Chart } from "../../shared/charts/chart";
import { ChartTheme } from "../../shared/charts/chart-theme";
import { type ChartPin, type SankeyNode, sankeyChart } from "../../shared/charts/options";
import { saveFile } from "../../shared/files/save-file";
import { Icon } from "../../shared/ui/icon";
import { InfoTip } from "../../shared/ui/info-tip";
import { PageHeader } from "../../shared/ui/page-header";
import { kindColor, yearSankey } from "../cashflow/year-sankey";
import { PathCard, pathKicker, pathLabel } from "../scenarios/path-card";
import { McSummary } from "../simulation/mc-summary";
import { type MultiversePath, multiverseChart } from "./multiverse-chart";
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
    InfoTip,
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
      [srOnly]="true"
    />

    <!-- Prerendered for a first visit (the sample plan); hidden before the first paint for people
         with their own plan (the wl-own-plan class from index.html), removed once the plan is read. -->
    @if (showBanner()) {
      <section
        aria-labelledby="sample-title"
        class="wl-sample-banner mb-4 flex flex-col gap-3 rounded-panel border border-accent bg-accent-soft p-4 lg:mb-5 lg:flex-row lg:items-center lg:justify-between lg:px-5 lg:py-3"
      >
        <div>
          <h2 id="sample-title" class="font-semibold">{{ t().plan.sampleTitle }}</h2>
          <p class="mt-0.5 max-w-3xl text-sm">{{ t().plan.sampleBody }}</p>
        </div>
        <div class="flex shrink-0 flex-wrap gap-2">
          <button type="button" class="wl-button min-h-9 text-sm" (click)="startEmpty()">
            {{ t().plan.startEmpty }}
          </button>
          <button
            type="button"
            class="wl-button-quiet min-h-9 text-sm"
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
                    <span class="sr-only">: {{ g.name }}</span>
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
          <div class="mb-4 flex justify-center lg:mb-5">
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
                  <span class="wl-switcher-kicker" aria-hidden="true">[{{ kicker(path) }}]</span>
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

          <div class="grid gap-5 xl:grid-cols-[minmax(0,1fr)_23rem]">
            <section
              aria-labelledby="chart-title"
              class="min-w-0 lg:flex lg:flex-col lg:rounded-panel lg:border lg:border-line lg:bg-surface lg:p-5 lg:shadow-(--wl-shadow)"
            >
              <div class="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <h2 id="chart-title" class="flex items-center gap-1 font-semibold lg:text-lg">
                  {{
                    t().dashboard.chartRange(
                      shownYears()[0] ?? proj.startYear,
                      shownYears().at(-1) ?? proj.startYear
                    )
                  }}
                  @if (!proj.firstShortfallYear) {
                    <wl-info
                      [label]="t().dashboard.chartInfo"
                      [text]="t().dashboard.noShortfall(proj.years.length)"
                    />
                  }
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
              }
              <wl-chart
                #projection
                [options]="chart()"
                [label]="chartLabel()"
                [tip]="focusIndex()"
                [height]="viewport.phone() ? '340px' : '100%'"
                class="lg:min-h-[400px] lg:flex-1"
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
                  @if (horizons().length > 0) {
                    <hr class="my-1 border-line" />
                    <p class="px-3 pt-1 pb-0.5 text-xs font-semibold text-ink-2">
                      {{ t().dashboard.viewYears }}
                    </p>
                    @for (n of horizons(); track n) {
                      <button
                        cdkMenuItemRadio
                        class="wl-menu-item"
                        [cdkMenuItemChecked]="shownHorizon() === n"
                        (cdkMenuItemTriggered)="horizon.set(n)"
                      >
                        <svg [wlIcon]="icons.Check" [size]="16" class="wl-menu-check"></svg>
                        {{ n === null ? t().dashboard.viewAll : t().dashboard.viewHorizon(n) }}
                      </button>
                    }
                  }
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
              <h2 id="goal-title" class="text-lg leading-snug font-semibold">
                {{ t().dashboard.mcTitle }}
              </h2>
              <wl-mc-summary layout="rows" class="flex-1" />
            </aside>
          </div>

          <!-- Wide screens: the year's money and today's allocation as two small flows, then a card
               per path, as in the concept. On a phone both are on the cash flow tab. -->
          <section aria-labelledby="stream-title" class="wl-panel mt-5 hidden p-5 lg:block">
            <div class="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="stream-title" class="text-lg font-semibold">
                {{ t().dashboard.streamTitle }}
              </h2>
              <a
                class="text-sm underline decoration-line-strong underline-offset-4 hover:decoration-ink"
                [routerLink]="i18n.link('/cashflow')"
                >{{ t().nav.cashflow }}</a
              >
            </div>
            <div
              class="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] xl:divide-x xl:divide-line"
            >
              <div class="grid min-w-0 grid-cols-2 gap-4 xl:pr-5">
                @if (flowMini(); as f) {
                  <wl-chart [options]="f.options" [label]="f.label" height="180px" />
                }
                @if (allocationMini(); as a) {
                  <wl-chart [options]="a.options" [label]="a.label" height="180px" />
                }
              </div>
              <div class="min-w-0">
                <h3 class="sr-only">{{ t().dashboard.paths }}</h3>
                <div class="grid h-full grid-cols-4 gap-3">
                  @for (path of store.paths(); track path.id) {
                    <wl-path-card
                      [path]="path"
                      [selected]="path.id === store.selected()?.id"
                      [compact]="true"
                    />
                  }
                </div>
              </div>
            </div>
          </section>

          <aside class="mt-5 text-sm text-ink-2" [attr.aria-label]="t().plan.assumptions">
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
  protected readonly viewport = inject(Viewport);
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

  /** The year's money in one step: income into taxes, costs, loans and what is kept. */
  protected readonly flowMini = computed(() => {
    const y = this.flowYear();
    const h = this.selHousehold();
    if (!y || !h) return null;
    const c = this.t().cashflow;
    const p = this.chartTheme.palette();
    const full = yearSankey(
      y,
      h,
      p,
      c,
      (_, category) => category,
      { kindName: (kind) => this.t().kinds.asset[kind] },
      0,
      true,
    );
    const links = full.links.filter((l) => l.source !== "savings");
    if (links.length === 0) return null;
    const used = new Set(links.flatMap((l) => [l.source, l.target]));
    // Short names, as in the concept; the tooltip and the label say the amounts.
    const d = this.t().dashboard;
    const short: Record<string, string> = {
      taxes: d.streamTaxes,
      "cat:all": d.streamCosts,
      loans: d.streamLoans,
      savings: d.streamSaved,
    };
    const nodes = full.nodes
      .filter((n) => used.has(n.key))
      .map((n) => ({ ...n, label: short[n.key] ?? n.label }));
    const cur = this.store.currency();
    const money = (v: number) => this.fmt.money(v, cur, { whole: true });
    const label = (key: string) => nodes.find((n) => n.key === key)?.label ?? key;
    return {
      options: sankeyChart(p, nodes, links, money, false, true),
      label: this.t().dashboard.streamLabel(
        y.year,
        links.map((l) => `${label(l.target)} ${money(l.value)}`).join(", "),
      ),
    };
  });

  /** Where the money is today: the assets by kind of account (kinds under 6 % join "other"). */
  protected readonly allocationMini = computed(() => {
    const nw = this.store.netWorth();
    if (!nw) return null;
    const p = this.chartTheme.palette();
    const parts = Object.entries(nw.byKind)
      .map(([kind, m]) => ({ kind: kind as AssetKind, value: m?.toNumber() ?? 0 }))
      .filter((x) => x.value > 0)
      .sort((a, b) => b.value - a.value);
    const total = parts.reduce((s, x) => s + x.value, 0);
    if (total <= 0) return null;
    const kept = new Map<AssetKind, number>();
    for (const x of parts) {
      const kind = x.value < total * 0.06 ? "other" : x.kind;
      kept.set(kind, (kept.get(kind) ?? 0) + x.value);
    }
    const nodes: SankeyNode[] = [
      { key: "assets", label: this.t().dashboard.streamAllocation, color: p.accent },
      ...[...kept.keys()].map((kind) => ({
        key: kind,
        label: this.t().kinds.asset[kind],
        color: kindColor(kind, p),
      })),
    ];
    const links = [...kept].map(([kind, value]) => ({ source: "assets", target: kind, value }));
    const cur = this.store.currency();
    const money = (v: number) => this.fmt.money(v, cur, { whole: true });
    return {
      options: sankeyChart(p, nodes, links, money, false, true),
      label: this.t().dashboard.allocationLabel(
        [...kept].map(([kind, v]) => `${this.t().kinds.asset[kind]} ${money(v)}`).join(", "),
      ),
    };
  });

  /**
   * The years the chart shows: the next 15 or 25, or the whole plan. Over 40 years compound growth
   * squeezes the paths into one line, so a longer plan opens on its next 25 years.
   */
  protected readonly horizon = signal<number | null>(25);
  protected readonly horizons = computed(() => {
    const n = this.store.paths()[0]?.projection.years.length ?? 0;
    const options: (number | null)[] = [15, 25].filter((h) => h < n);
    return options.length > 0 ? [...options, null] : [];
  });
  /** The horizon in force: a choice longer than the plan shows the whole plan. */
  protected readonly shownHorizon = computed(() => {
    const h = this.horizon();
    return h !== null && this.horizons().includes(h) ? h : null;
  });
  protected readonly shownYears = computed(() => {
    const proj = this.store.paths()[0]?.projection ?? this.selProj();
    const all = proj?.years.map((y) => y.year) ?? [];
    const h = this.shownHorizon();
    return h ? all.slice(0, h) : all;
  });

  /** The year whose card shows by default: the year the plan reaches its goal, else 15 years on. */
  private readonly focusYear = computed(() => {
    const years = this.shownYears();
    const reached = this.goal()?.reached;
    if (reached && years.includes(reached)) return reached;
    return years[Math.min(years.length - 1, 14)] ?? null;
  });
  protected readonly focusIndex = computed(() => {
    const f = this.focusYear();
    const i = f == null ? -1 : this.shownYears().indexOf(f);
    return i >= 0 ? i : null;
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

  /**
   * Every path with its own Monte Carlo P10–P90 range: the highlighted path's from its own run (the
   * full one once it has been started), the others' from a small run each; in today's money when the
   * view asks.
   */
  protected readonly chart = computed(() => {
    const paths = this.store.paths();
    const p = this.chartTheme.palette();
    const cur = this.store.currency();
    const years = this.shownYears();
    if (paths.length === 0 || years.length === 0) return {};
    const n = years.length;
    const real = this.real();
    const inflation = Number(this.inflation()) / 100;
    const deflate = (v: number, i: number) => (real ? v / (1 + inflation) ** (i + 1) : v);
    const selected = this.store.selected()?.id ?? BASELINE;
    const latest = this.sim.latest();
    const ranges = this.sim.bands();
    const goal = this.selHousehold()?.goals.find((g) => g.currency === cur);
    const list: MultiversePath[] = paths.map((path) => {
      const own = ranges.get(path.id);
      const range =
        path.id === selected && latest
          ? { low: latest.summary.bands.p10, high: latest.summary.bands.p90 }
          : own && own.projection === path.projection
            ? { low: own.p10, high: own.p90 }
            : null;
      return {
        name: this.pathName(path),
        color: p.scenarios[path.slot] ?? p.accent,
        slot: path.slot,
        selected: path.id === selected,
        data: years.map((_, i) => {
          const y = path.projection.years[i];
          return y ? (real ? y.netWorthReal : y.netWorth).toNumber() : null;
        }),
        band:
          range && this.showBand()
            ? {
                low: range.low.slice(0, n).map(deflate),
                high: range.high.slice(0, n).map(deflate),
              }
            : null,
      };
    });
    const last = years.at(-1) ?? 0;
    return multiverseChart(
      p,
      years,
      list,
      {
        axis: (v) => this.fmt.compactMoney(v, cur),
        compact: (v) => this.fmt.compactMoney(v, cur),
      },
      {
        pins: this.pins().filter((pin) => Number(pin.x) <= last),
        markLine: goal
          ? { value: Number(goal.target), label: `${this.t().dashboard.goal}: ${goal.name}` }
          : null,
        focus: this.focusYear(),
        compact: this.viewport.phone(),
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
