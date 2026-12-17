import { ChangeDetectionStrategy, Component, computed, inject } from "@angular/core";
import { Format } from "../format/format";
import { I18n } from "../i18n/i18n";
import { PlanStore } from "../state/plan.store";

/** The quiet KPI row above every page: net worth today, the first goal, the plan and its paths. */
@Component({
  selector: "wl-plan-summary",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- Always drawn at one height, so the page below never jumps when the plan loads. Wide screens:
         label over a larger figure, as in the concept. -->
    <section
      [attr.aria-label]="t().shell.summary"
      class="min-h-[2.8125rem] border-b border-line bg-bg/80 px-4 py-2.5 backdrop-blur md:px-8 lg:min-h-[4.25rem]"
    >
      @if (kpis(); as k) {
        <dl class="mx-auto flex max-w-7xl items-center gap-x-4 text-sm sm:gap-x-8 lg:justify-end">
          <div class="flex shrink-0 items-baseline gap-2 lg:flex-col lg:gap-0">
            <dt class="text-ink-2">{{ t().shell.kpiNetWorth }}</dt>
            <dd class="num text-base font-semibold lg:text-xl" data-testid="kpi-net-worth">
              {{ k.netWorth }}
            </dd>
          </div>
          @if (k.goal) {
            <div
              class="hidden min-w-0 items-baseline gap-2 border-l border-line pl-8 xl:flex xl:flex-col xl:gap-0"
            >
              <dt class="text-ink-2">{{ t().shell.kpiGoal }}</dt>
              <dd class="num truncate text-base font-semibold lg:text-xl">
                {{ k.goal }}
                <span class="font-normal text-ink-2">· {{ k.goalName }}</span>
              </dd>
            </div>
          }
          <div
            class="flex min-w-0 items-baseline gap-2 border-line lg:flex-col lg:gap-0 lg:border-l lg:pl-8"
          >
            <dt class="sr-only text-ink-2 sm:not-sr-only">{{ t().shell.kpiPlan }}</dt>
            <dd class="flex min-w-0 items-center gap-2 font-semibold lg:text-xl">
              <span class="truncate">{{ k.plan }}</span>
              @if (k.paths) {
                <span class="hidden shrink-0 font-normal text-ink-2 xl:inline"
                  >· {{ k.paths }}</span
                >
              }
              @if (store.sample()) {
                <span class="wl-chip">{{ t().shell.sampleTag }}</span>
              }
            </dd>
          </div>
        </dl>
      }
    </section>
  `,
})
export class PlanSummary {
  protected readonly store = inject(PlanStore);
  protected readonly fmt = inject(Format);
  protected readonly t = inject(I18n).t;

  protected readonly kpis = computed(() => {
    const h = this.store.household();
    const nw = this.store.netWorth();
    if (!h || !nw) return null;
    const goal = h.goals.find((g) => g.currency === h.baseCurrency) ?? h.goals[0];
    return {
      netWorth: this.fmt.money(nw.netWorth, h.baseCurrency, { whole: true }),
      goal: goal ? this.fmt.money(goal.target, goal.currency, { whole: true }) : null,
      goalName: goal?.name ?? null,
      plan: h.name,
      paths:
        this.store.paths().length > 1 ? this.t().shell.kpiPaths(this.store.paths().length) : null,
    };
  });
}
