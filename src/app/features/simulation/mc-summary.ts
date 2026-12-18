import { ChangeDetectionStrategy, Component, computed, inject, input } from "@angular/core";
import { Cpu, OctagonAlert, ShieldCheck, TriangleAlert } from "lucide";
import { Format } from "../../core/format/format";
import { I18n } from "../../core/i18n/i18n";
import { Simulation } from "../../core/simulation/simulation";
import { PlanStore } from "../../core/state/plan.store";
import { Icon } from "../../shared/ui/icon";
import { InfoTip } from "../../shared/ui/info-tip";
import { Ring } from "../../shared/ui/ring";

/**
 * The Monte Carlo result of the highlighted path in short: the chance ring, the median, the worst tenth
 * and the safe withdrawal rate, the stress test verdicts, and the button that runs the full simulation
 * in Web Workers with the stress test page's settings. `rows` is the overview's side panel, `strip`
 * the phone's Monte Carlo tab (figures in three columns).
 */
@Component({
  selector: "wl-mc-summary",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, Ring, InfoTip],
  template: `
    <!-- The side panel under the chart (1024–1279 px wide) lays its four parts out two by two. -->
    <div
      [class]="
        layout() === 'rows'
          ? 'flex flex-col gap-5 lg:max-xl:grid lg:max-xl:grid-cols-2 lg:max-xl:gap-x-10'
          : 'flex flex-col gap-5'
      "
    >
      <div class="flex items-center justify-center gap-3">
        @if (mc(); as m) {
          <wl-ring
            [progress]="m.chance"
            [value]="fmt.percent(m.chance * 100, 0)"
            [caption]="t().dashboard.mcSuccess"
            [label]="
              m.goalName
                ? t().dashboard.mcRingGoal(fmt.percent(m.chance * 100, 0), m.goalName, m.goalYear!)
                : t().dashboard.mcRingLasts(fmt.percent(m.chance * 100, 0))
            "
          />
        } @else {
          <div
            class="grid size-44 shrink-0 place-items-center rounded-full border-[9px] border-line"
          >
            <p role="status" class="max-w-28 text-center text-xs text-ink-2">
              {{ t().dashboard.mcPending }}
            </p>
          </div>
        }
        <div class="flex max-w-28 flex-col items-start gap-1">
          <p class="text-xs text-ink-2">{{ t().dashboard.mcLive }}</p>
          <!-- The goal in words: what the ring counts, how far the plan is today, when it gets there. -->
          <wl-info
            [label]="t().dashboard.goalInfo"
            [text]="goalText()"
            align="end"
            testId="goal-progress"
          />
        </div>
      </div>

      @if (mc(); as m) {
        <dl
          data-testid="mc-numbers"
          [class]="
            layout() === 'strip'
              ? 'wl-panel grid grid-cols-3 divide-x divide-line text-center'
              : 'flex flex-col gap-2.5 text-sm lg:max-xl:col-start-1'
          "
        >
          @for (n of numbers(); track n.label) {
            <div
              [class]="
                layout() === 'strip'
                  ? 'flex flex-col justify-between gap-1 px-2 py-3'
                  : 'flex items-center justify-between gap-3'
              "
              [title]="n.title ?? ''"
            >
              <dt
                [class]="
                  layout() === 'strip' ? 'text-xs text-ink-2' : 'flex items-center gap-1 text-ink-2'
                "
              >
                {{ layout() === "strip" ? n.short : n.label }}
                @if (n.info && m.withdrawal; as w) {
                  <wl-info
                    [label]="t().dashboard.swrInfo"
                    [text]="t().simulation.swrNote(w.years, fmt.percent(w.confidence * 100, 0))"
                    [align]="layout() === 'strip' ? 'end' : 'center'"
                    class="-my-1"
                  />
                }
              </dt>
              <dd
                class="num font-semibold"
                [class.text-base]="layout() === 'rows'"
                [class.text-lg]="layout() === 'strip'"
                [class.text-negative]="n.negative"
              >
                {{ n.value }}
              </dd>
            </div>
          }
        </dl>
      }

      <div
        [class]="
          layout() === 'rows'
            ? 'border-t border-line pt-4 lg:max-xl:col-start-2 lg:max-xl:row-span-2 lg:max-xl:row-start-1 lg:max-xl:border-t-0 lg:max-xl:pt-0'
            : ''
        "
      >
        <h3 class="mb-2.5 font-semibold" [class.text-lg]="layout() === 'strip'">
          {{ t().dashboard.stressTitle }}
        </h3>
        @if (stress(); as list) {
          <ul class="flex flex-col gap-2 text-sm" data-testid="stress-verdicts">
            @for (r of list; track r.id) {
              <li
                class="flex min-h-11 items-center justify-between gap-3 rounded-control border border-line-strong bg-surface-2/40 px-3 py-1.5"
              >
                <span>{{ t().simulation.stress[r.id].name }}</span>
                <!-- Wide screens: the verdict as coloured words; phones: a chip, as in each concept. -->
                <span
                  [class]="
                    layout() === 'strip'
                      ? 'wl-pill'
                      : 'inline-flex items-center gap-1.5 text-right font-semibold whitespace-nowrap'
                  "
                  [class.text-positive]="r.verdict === 'safe'"
                  [class.text-warning]="r.verdict === 'caution'"
                  [class.text-negative]="r.verdict === 'at-risk'"
                >
                  @switch (r.verdict) {
                    @case ("safe") {
                      <svg [wlIcon]="icons.ShieldCheck" [size]="14"></svg>
                    }
                    @case ("caution") {
                      <svg [wlIcon]="icons.TriangleAlert" [size]="14"></svg>
                    }
                    @default {
                      <svg [wlIcon]="icons.OctagonAlert" [size]="14"></svg>
                    }
                  }
                  {{
                    t().simulation.verdictOdds(
                      t().simulation.verdicts[r.verdict],
                      fmt.percent(r.success * 100, 0)
                    )
                  }}
                </span>
              </li>
            }
          </ul>
        } @else {
          <p class="text-sm text-ink-2">{{ t().dashboard.stressBody }}</p>
        }
      </div>

      <div class="flex flex-col gap-2 lg:max-xl:col-span-2">
        <button
          type="button"
          class="wl-button wl-button-hero w-full flex-col justify-center gap-0"
          [class]="layout() === 'strip' ? 'min-h-14 py-2' : 'min-h-11 py-2 text-sm'"
          [disabled]="sim.running()"
          (click)="run()"
        >
          <span class="flex items-center gap-2">
            <svg [wlIcon]="icons.Cpu" [size]="18"></svg>
            @if (sim.running()) {
              {{ t().simulation.running }}
            } @else if (layout() === "strip") {
              {{ t().dashboard.runMc(fmt.decimal(sim.paths(), 0)) }}
            } @else {
              {{ t().dashboard.runMcWorker(fmt.decimal(sim.paths(), 0)) }}
            }
          </span>
          @if (layout() === "strip") {
            <span class="text-xs font-medium opacity-85" aria-hidden="true">{{
              t().dashboard.runMcSub
            }}</span>
          }
        </button>
        <p role="status" class="min-h-5 text-center text-sm text-ink-2" data-testid="mc-status">
          @if (sim.error(); as e) {
            <span class="text-negative">{{ t().simulation.failed(e) }}</span>
          } @else if (sim.running()) {
            {{ t().simulation.running }}
          } @else if (sim.finished(); as f) {
            {{ t().simulation.done(fmt.decimal(f.summary.paths, 0), fmt.decimal(f.ms / 1000, 1)) }}
          }
        </p>
      </div>
    </div>
  `,
  host: { class: "block" },
})
export class McSummary {
  readonly layout = input<"rows" | "strip">("rows");
  protected readonly icons = { Cpu, OctagonAlert, ShieldCheck, TriangleAlert };
  protected readonly store = inject(PlanStore);
  protected readonly sim = inject(Simulation);
  protected readonly fmt = inject(Format);
  protected readonly t = inject(I18n).t;

  protected readonly mc = computed(() => {
    const r = this.sim.latest();
    if (!r) return null;
    const s = r.summary;
    const h = this.store.selected()?.household;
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
      withdrawal: r.withdrawal,
    };
  });

  protected readonly stress = computed(() => this.sim.latest()?.stress ?? null);

  /** The figures under the ring: label for the side panel, short label for the phone's strip. */
  protected readonly numbers = computed(() => {
    const m = this.mc();
    if (!m) return [];
    const cur = this.store.currency();
    const d = this.t().dashboard;
    const s = this.t().simulation;
    const list: {
      label: string;
      short: string;
      value: string;
      negative: boolean;
      title?: string;
      info?: boolean;
    }[] = [];
    if (m.goalName)
      list.push({
        label: d.mcLasts,
        short: d.mcLasts,
        value: this.fmt.percent(m.success * 100, 0),
        negative: false,
      });
    list.push(
      {
        label: d.mcMedian(m.endYear),
        short: s.median,
        value: this.fmt.compactMoney(m.endMedian, cur),
        negative: false,
        title: this.fmt.money(m.endMedian, cur, { whole: true }),
      },
      {
        label: d.mcWorst10,
        short: d.mcWorst10,
        value: this.fmt.compactMoney(m.endP10, cur),
        negative: m.endP10 < 0,
        title: this.fmt.money(m.endP10, cur, { whole: true }),
      },
      {
        label: s.swr,
        short: s.swrShort,
        value: m.withdrawal ? this.fmt.percent(m.withdrawal.rate * 100, 2, 2) : s.swrNone,
        negative: false,
        info: true,
      },
    );
    // The phone's strip keeps the three figures of the concept; the goal line above covers the rest.
    return this.layout() === "strip" ? list.filter((n) => n.label !== d.mcLasts) : list;
  });

  /** The first goal in the plan's currency: progress today and the first year the plan reaches it. */
  protected readonly goal = computed(() => {
    const path = this.store.selected();
    const h = path?.household;
    const nw = this.store.netWorth();
    const g = h?.goals.find((x) => x.currency === h.baseCurrency);
    if (!g || !nw || !path) return null;
    const target = Number(g.target);
    if (!(target > 0)) return null;
    const reached =
      path.projection.years.find((y) => y.netWorth.toNumber() >= target)?.year ?? null;
    return {
      name: g.name,
      target: g.target,
      currency: g.currency,
      progress: Math.max(0, nw.netWorth.toNumber() / target),
      reached,
    };
  });

  /** What the ring counts and where the plan stands, for the info button beside the ring. */
  protected readonly goalText = computed(() => {
    const d = this.t().dashboard;
    const m = this.mc();
    const g = this.goal();
    const ring = m
      ? m.goalName
        ? d.mcRingGoal(this.fmt.percent(m.chance * 100, 0), m.goalName, m.goalYear!)
        : d.mcRingLasts(this.fmt.percent(m.chance * 100, 0))
      : d.mcPending;
    if (!g) return `${ring}. ${d.noGoal}`;
    return `${ring}. ${d.goalRing(this.fmt.percent(g.progress * 100, 0), g.name)}: ${this.fmt.money(
      g.target,
      g.currency,
      { whole: true },
    )} · ${g.reached ? d.goalReached(g.reached) : d.goalNotReached}.`;
  });

  protected run(): void {
    void this.sim.runSelected().catch(() => undefined);
  }
}
