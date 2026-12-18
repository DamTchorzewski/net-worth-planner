import { ChangeDetectionStrategy, Component, computed, inject } from "@angular/core";
import { Format } from "../format/format";
import { I18n } from "../i18n/i18n";
import { PlanStore } from "../state/plan.store";

/** The top bar's figures on wide screens: net worth today, the first goal, the plan and its paths. */
@Component({
  selector: "wl-plan-summary",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- The top bar's figures, as in the concept: label over a larger value, thin rules between. -->
    <section [attr.aria-label]="t().shell.summary" class="block min-h-12">
      @if (kpis(); as k) {
        <dl class="flex items-center justify-end divide-x divide-line">
          <div class="flex shrink-0 flex-col pr-5">
            <dt class="text-sm text-ink-2">{{ t().shell.kpiNetWorth }}</dt>
            <dd class="num text-xl font-semibold" data-testid="kpi-net-worth">
              {{ k.netWorth }}
            </dd>
          </div>
          @if (k.goal) {
            <div class="flex min-w-0 shrink-0 flex-col px-5">
              <dt class="text-sm text-ink-2" [title]="k.goalName ?? ''">
                {{ t().shell.kpiGoal }}<span class="sr-only">: {{ k.goalName }}</span>
              </dt>
              <dd class="num text-xl font-semibold">{{ k.goal }}</dd>
            </div>
          }
          <div class="hidden min-w-0 flex-col pl-5 xl:flex">
            <dt class="text-sm text-ink-2">{{ t().shell.kpiActive }}</dt>
            <dd class="flex min-w-0 items-center gap-2 text-xl font-semibold">
              <span class="truncate"
                >{{ k.plan }}
                @if (k.paths) {
                  <!-- Beside the plan name from 1440 px; narrower bars keep it for screen readers. -->
                  <span class="font-normal text-ink-2 max-[90rem]:sr-only">({{ k.paths }})</span>
                }
              </span>
              @if (store.sample()) {
                <!-- The sample banner says it on the overview; the tag keeps it in view elsewhere. -->
                <span class="wl-chip shrink-0 text-xs">{{ t().shell.sampleTag }}</span>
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
