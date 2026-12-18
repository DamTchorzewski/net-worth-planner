import { ChangeDetectionStrategy, Component, computed, inject, signal } from "@angular/core";
import { type AssetKind, DEFAULT_VOLATILITY, type ReturnModel } from "@engine/index";
import { Cpu, OctagonAlert, ShieldCheck, TriangleAlert } from "lucide";
import { Icon } from "../../shared/ui/icon";
import { Format } from "../../core/format/format";
import { I18n } from "../../core/i18n/i18n";
import { PATH_COUNTS, type SimulationResult, Simulation } from "../../core/simulation/simulation";
import { type PlanPath, PlanStore } from "../../core/state/plan.store";
import { Chart } from "../../shared/charts/chart";
import { ChartTheme } from "../../shared/charts/chart-theme";
import { fanChart } from "../../shared/charts/options";
import { SelectField, TextField } from "../../shared/ui/fields";
import { PageHeader } from "../../shared/ui/page-header";
import { Ring } from "../../shared/ui/ring";
import { McSummary } from "./mc-summary";

/**
 * Monte Carlo of one path: how often the money lasts, the range of outcomes, the stress tests. A phone
 * opens on the result (ring, three figures, the stress verdicts and the run button), the settings follow.
 */
@Component({
  selector: "wl-simulation-page",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, PageHeader, Chart, Ring, SelectField, TextField, McSummary],
  template: `
    <wl-page-header
      [title]="t().pages.simulation.title"
      [lead]="t().pages.simulation.lead"
      [phoneTitle]="t().pages.simulation.phoneTitle"
      [phoneLead]="t().pages.simulation.phoneLead(store.paths().length || 1)"
    />

    @if (!store.household()) {
      <p role="status" class="text-ink-2">{{ t().plan.loading }}</p>
    } @else {
      <div class="grid grid-cols-1 gap-6 xl:grid-cols-[21rem_minmax(0,1fr)]">
        <wl-mc-summary layout="strip" class="lg:hidden" />
        <form
          class="wl-panel flex flex-col gap-4 self-start p-5 xl:col-start-1 xl:row-start-1"
          aria-labelledby="sim-settings"
          (submit)="$event.preventDefault(); run()"
        >
          <h2 id="sim-settings" class="text-lg font-semibold">{{ s().settingsTitle }}</h2>
          <wl-select-field
            name="path"
            [label]="s().path"
            [options]="pathOptions()"
            [value]="pathId()"
            (valueChange)="store.selectPath($event)"
          />
          <wl-select-field
            name="paths"
            [label]="s().paths"
            [options]="countOptions()"
            [value]="String(sim.paths())"
            (valueChange)="sim.paths.set(+$event)"
          />
          <fieldset class="flex flex-col gap-2">
            <legend class="wl-label mb-1">{{ s().model }}</legend>
            @for (m of models; track m) {
              <label class="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="model"
                  [value]="m"
                  [checked]="sim.model() === m"
                  (change)="sim.model.set(m)"
                />
                {{ m === "normal" ? s().modelNormal : s().modelFat }}
              </label>
            }
          </fieldset>
          <wl-text-field
            name="seed"
            type="number"
            inputmode="numeric"
            [label]="s().seed"
            [hint]="s().seedHint"
            [value]="seedText()"
            (valueChange)="setSeed($event)"
          />
          <!-- On a phone the run button is the large one above the settings. -->
          <button
            type="submit"
            class="wl-button wl-button-hero hidden min-h-14 flex-col justify-center gap-0 py-2 lg:inline-flex"
            [disabled]="sim.running()"
          >
            <span class="flex items-center gap-2">
              <svg [wlIcon]="icons.Cpu" [size]="18"></svg>
              {{ sim.running() ? s().running : s().run(fmt.decimal(sim.paths(), 0)) }}
            </span>
            <span class="text-xs font-medium opacity-85" aria-hidden="true">{{
              t().dashboard.runMcSub
            }}</span>
          </button>
          <p role="status" class="min-h-5 text-sm text-ink-2" data-testid="sim-status">
            @if (sim.error(); as e) {
              <span class="text-negative">{{ s().failed(e) }}</span>
            } @else if (sim.running()) {
              {{ s().running }}
            } @else if (finished(); as f) {
              {{ s().done(fmt.decimal(f.summary.paths, 0), fmt.decimal(f.ms / 1000, 1)) }}
            }
          </p>
        </form>

        <!-- Results on the right; on wide screens the assumptions stay under the form, so the results
             arriving never push them away. -->
        <div class="flex min-w-0 flex-col gap-6 xl:col-start-2 xl:row-span-2 xl:row-start-1">
          @if (result(); as r) {
            <section
              aria-labelledby="sim-result"
              class="wl-panel hidden gap-6 p-5 md:grid-cols-[auto_1fr] lg:grid"
            >
              <h2 id="sim-result" class="text-lg font-semibold md:col-span-2">
                {{ s().resultTitle }}
              </h2>
              <wl-ring
                [progress]="r.summary.success"
                [value]="fmt.percent(r.summary.success * 100, 0)"
                [caption]="s().successCaption"
                [label]="s().successLabel(fmt.percent(r.summary.success * 100, 0))"
              />
              <div class="flex flex-col gap-3">
                <dl class="divide-y divide-line text-sm" data-testid="sim-numbers">
                  @if (goalChance(r); as g) {
                    <div class="flex items-baseline justify-between gap-3 py-2">
                      <dt class="text-ink-2">{{ s().goalChance(g.name, g.year) }}</dt>
                      <dd class="num font-semibold">{{ fmt.percent(g.chance * 100, 0) }}</dd>
                    </div>
                  }
                  <div class="flex items-baseline justify-between gap-3 py-2">
                    <dt class="text-ink-2">{{ s().endMedian(endYear(r)) }}</dt>
                    <dd class="text-right">
                      <span class="num block font-semibold">{{ money(r.summary.endMedian) }}</span>
                      <span class="num block text-xs text-ink-2">{{
                        s().endReal(money(r.summary.endMedianReal))
                      }}</span>
                    </dd>
                  </div>
                  <div class="flex items-baseline justify-between gap-3 py-2">
                    <dt class="text-ink-2">{{ s().endP10(endYear(r)) }}</dt>
                    <dd class="num font-semibold" [class.text-negative]="r.summary.endP10 < 0">
                      {{ money(r.summary.endP10) }}
                    </dd>
                  </div>
                  <div
                    class="flex items-baseline justify-between gap-3 py-2"
                    [title]="
                      r.withdrawal
                        ? s().swrNote(
                            r.withdrawal.years,
                            fmt.percent(r.withdrawal.confidence * 100, 0)
                          )
                        : ''
                    "
                  >
                    <dt class="text-ink-2">{{ s().swr }}</dt>
                    <dd class="num font-semibold" data-testid="swr">
                      {{ r.withdrawal ? fmt.percent(r.withdrawal.rate * 100, 2, 2) : s().swrNone }}
                    </dd>
                  </div>
                </dl>
                <p
                  class="text-sm"
                  [class.text-negative]="r.summary.ruinYear !== null"
                  [class.text-positive]="r.summary.ruinYear === null"
                >
                  @if (r.summary.ruinYear !== null) {
                    {{
                      s().ruin(fmt.percent((1 - r.summary.success) * 100, 0), r.summary.ruinYear)
                    }}
                  } @else {
                    {{ s().noRuin }}
                  }
                </p>
              </div>
            </section>

            <section aria-labelledby="fan-title" class="wl-panel min-w-0 p-5">
              <h2 id="fan-title" class="mb-2 text-lg font-semibold">{{ s().fanTitle }}</h2>
              <wl-chart [options]="fan()" [label]="fanLabel()" height="380px" />
              <details class="mt-2">
                <summary class="cursor-pointer py-2 text-sm font-semibold">
                  {{ t().common.showData }}
                </summary>
                <div
                  class="max-h-[28rem] overflow-auto"
                  tabindex="0"
                  role="region"
                  [attr.aria-label]="s().fanTitle"
                >
                  <table class="wl-table">
                    <thead class="sticky top-0 bg-surface">
                      <tr>
                        <th scope="col">{{ t().common.year }}</th>
                        <th scope="col" class="num">P10</th>
                        <th scope="col" class="num">P25</th>
                        <th scope="col" class="num">{{ s().median }}</th>
                        <th scope="col" class="num">P75</th>
                        <th scope="col" class="num">P90</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (y of r.summary.years; track y; let i = $index) {
                        <tr>
                          <th scope="row" class="font-normal">{{ y }}</th>
                          <td class="num">{{ money(r.summary.bands.p10[i]!) }}</td>
                          <td class="num">{{ money(r.summary.bands.p25[i]!) }}</td>
                          <td class="num font-semibold">{{ money(r.summary.bands.p50[i]!) }}</td>
                          <td class="num">{{ money(r.summary.bands.p75[i]!) }}</td>
                          <td class="num">{{ money(r.summary.bands.p90[i]!) }}</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              </details>
            </section>

            <section aria-labelledby="stress-title" class="hidden lg:block">
              <h2 id="stress-title" class="mb-3 text-lg font-semibold">{{ s().stressTitle }}</h2>
              <ul class="grid gap-4 md:grid-cols-2" data-testid="stress-cards">
                @for (c of r.stress; track c.id) {
                  <li class="wl-panel flex flex-col gap-2 p-4">
                    <div class="flex items-start justify-between gap-3">
                      <h3 class="font-semibold">{{ s().stress[c.id].name }}</h3>
                      <span
                        class="wl-pill shrink-0"
                        [class.text-positive]="c.verdict === 'safe'"
                        [class.text-warning]="c.verdict === 'caution'"
                        [class.text-negative]="c.verdict === 'at-risk'"
                      >
                        @switch (c.verdict) {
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
                        {{
                          s().verdictOdds(s().verdicts[c.verdict], fmt.percent(c.success * 100, 0))
                        }}
                      </span>
                    </div>
                    <p class="text-sm text-ink-2">{{ s().stress[c.id].body }}</p>
                    <p class="num text-sm">
                      {{ s().endMedian(endYear(r)) }}: {{ money(c.endMedian) }}
                    </p>
                  </li>
                }
              </ul>
            </section>
          } @else {
            <p role="status" class="wl-panel p-5 text-ink-2">{{ t().dashboard.mcPending }}</p>
          }
        </div>

        <section
          aria-labelledby="assumptions-title"
          class="wl-panel min-w-0 self-start p-5 text-sm xl:col-start-1 xl:row-start-2"
        >
          <h2 id="assumptions-title" class="text-lg font-semibold">{{ s().assumptionsTitle }}</h2>
          <p class="mt-2 max-w-prose text-ink-2">{{ s().assumptionsBody }}</p>
          <h3 class="mt-4 font-semibold">{{ s().volatilityTitle }}</h3>
          <div
            class="mt-2 overflow-x-auto"
            tabindex="0"
            role="region"
            [attr.aria-label]="s().volatilityTitle"
          >
            <table class="wl-table">
              <thead>
                <tr>
                  <th scope="col">{{ t().common.name }}</th>
                  <th scope="col" class="num">{{ s().expected }}</th>
                  <th scope="col" class="num">{{ s().volatility }}</th>
                </tr>
              </thead>
              <tbody>
                @for (a of accounts(); track a.id) {
                  <tr>
                    <th scope="row" class="font-normal">
                      {{ a.name }} <span class="text-ink-2">({{ a.kind }})</span>
                    </th>
                    <td class="num">{{ fmt.percent(a.expected) }}</td>
                    <td class="num">{{ fmt.percent(a.volatility) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <p class="mt-4 font-semibold">{{ s().notAdvice }}</p>
        </section>
      </div>
    }
  `,
})
export class SimulationPage {
  protected readonly icons = { Cpu, OctagonAlert, ShieldCheck, TriangleAlert };
  protected readonly String = String;
  protected readonly store = inject(PlanStore);
  protected readonly sim = inject(Simulation);
  protected readonly i18n = inject(I18n);
  protected readonly fmt = inject(Format);
  private readonly chartTheme = inject(ChartTheme);
  protected readonly t = this.i18n.t;
  protected readonly s = computed(() => this.t().simulation);

  protected readonly models: ReturnModel[] = ["normal", "fat-tailed"];

  protected readonly pathId = computed(() => this.store.selected()?.id ?? "");
  protected readonly pathOptions = computed(() =>
    this.store.paths().map((p) => ({ value: p.id, label: this.pathName(p) })),
  );
  protected readonly countOptions = computed(() =>
    PATH_COUNTS.map((n) => ({
      value: String(n),
      label: this.s().pathsOption(this.fmt.decimal(n, 0)),
    })),
  );

  /** The full run while it still describes the chosen path, otherwise the overview's quick run. */
  protected readonly finished = this.sim.finished;
  protected readonly result = this.sim.latest;

  protected readonly accounts = computed(() => {
    const h = this.store.selected()?.household;
    if (!h) return [];
    const kinds = this.t().kinds.asset as Record<AssetKind, string>;
    return h.accounts.map((a) => ({
      id: a.id,
      name: a.name,
      kind: kinds[a.kind],
      expected: Number(a.annualReturn),
      volatility: DEFAULT_VOLATILITY[a.kind],
    }));
  });

  protected pathName(p: PlanPath): string {
    return p.scenario ? p.name : this.t().dashboard.baseline;
  }

  protected money(v: number): string {
    return this.fmt.money(v, this.store.currency(), { whole: true });
  }

  protected endYear(r: SimulationResult): number {
    return r.summary.years.at(-1) ?? 0;
  }

  protected goalChance(r: SimulationResult): { name: string; year: number; chance: number } | null {
    const h = this.store.selected()?.household;
    const g = h?.goals.find((x) => x.currency === h.baseCurrency);
    if (!g || r.summary.goal === null) return null;
    return { name: g.name, year: Number(g.date.slice(0, 4)), chance: r.summary.goal };
  }

  /** The seed as typed (an empty field is allowed while typing); the run uses the number. */
  protected readonly seedText = signal(String(this.sim.seed()));

  protected setSeed(value: string): void {
    this.seedText.set(value);
    const seed = Math.trunc(Number(value));
    this.sim.seed.set(Number.isFinite(seed) ? seed : 0);
  }

  protected run(): void {
    void this.sim.runSelected().catch(() => undefined);
  }

  protected readonly fan = computed(() => {
    const r = this.result();
    if (!r) return {};
    const p = this.chartTheme.palette();
    const cur = this.store.currency();
    const slot = this.store.selected()?.slot ?? 0;
    return fanChart(
      p,
      r.summary.years,
      r.summary.bands,
      {
        median: this.s().median,
        plan: this.s().plan,
        worst: this.s().worst,
        outer: this.s().outer,
        inner: this.s().inner,
      },
      r.projection.years.map((y) => y.netWorth.toNumber()),
      r.summary.worst,
      p.scenarios[slot] ?? p.accent,
      {
        axis: (v) => this.fmt.compactMoney(v, cur),
        value: (v) => this.fmt.money(v, cur, { whole: true }),
      },
    );
  });

  protected readonly fanLabel = computed(() => {
    const r = this.result();
    if (!r) return "";
    const last = r.summary.years.length - 1;
    return this.s().fanLabel(
      r.summary.years.length,
      this.money(r.summary.bands.p50[last] ?? 0),
      this.money(r.summary.bands.p10[last] ?? 0),
      this.money(r.summary.bands.p90[last] ?? 0),
    );
  });
}
