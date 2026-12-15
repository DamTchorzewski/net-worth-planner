import { ChangeDetectionStrategy, Component, computed, inject } from "@angular/core";
import { Format } from "../format/format";
import { I18n } from "../i18n/i18n";
import { PlanStore } from "../state/plan.store";

/** The quiet KPI row above every page: net worth today, the first goal, the plan's name. */
@Component({
  selector: "wl-plan-summary",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (kpis(); as k) {
      <section
        [attr.aria-label]="t().shell.summary"
        class="border-b border-line bg-bg/80 px-4 py-2.5 backdrop-blur md:px-8"
      >
        <dl
          class="mx-auto flex max-w-7xl flex-wrap items-center gap-x-8 gap-y-2 text-sm lg:justify-end"
        >
          <div class="flex items-baseline gap-2">
            <dt class="text-ink-2">{{ t().shell.kpiNetWorth }}</dt>
            <dd class="num text-base font-semibold" data-testid="kpi-net-worth">
              {{ k.netWorth }}
            </dd>
          </div>
          @if (k.goal) {
            <div class="hidden items-baseline gap-2 border-line sm:flex lg:border-l lg:pl-8">
              <dt class="text-ink-2">{{ t().shell.kpiGoal }}</dt>
              <dd class="num text-base font-semibold">
                {{ k.goal }}
                <span class="font-normal text-ink-2">· {{ k.goalName }}</span>
              </dd>
            </div>
          }
          <div class="flex min-w-0 items-baseline gap-2 border-line lg:border-l lg:pl-8">
            <dt class="text-ink-2">{{ t().shell.kpiPlan }}</dt>
            <dd class="flex min-w-0 items-center gap-2 font-semibold">
              <span class="truncate">{{ k.plan }}</span>
              @if (store.sample()) {
                <span class="wl-chip">{{ t().shell.sampleTag }}</span>
              }
            </dd>
          </div>
        </dl>
      </section>
    }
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
    };
  });
}
