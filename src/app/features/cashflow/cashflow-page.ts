import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  viewChild,
} from "@angular/core";
import { RouterLink } from "@angular/router";
import { type Flow, type OneOffEvent } from "@engine/index";
import { Pencil, Plus, Trash2 } from "lucide";
import { Icon } from "../../shared/ui/icon";
import { Format } from "../../core/format/format";
import { I18n } from "../../core/i18n/i18n";
import { PlanStore } from "../../core/state/plan.store";
import { Chart } from "../../shared/charts/chart";
import { ChartTheme } from "../../shared/charts/chart-theme";
import { sankeyChart } from "../../shared/charts/options";
import { Confirm } from "../../shared/ui/confirm";
import { Dialog } from "../../shared/ui/dialog";
import { SelectField } from "../../shared/ui/fields";
import { PageHeader } from "../../shared/ui/page-header";
import { EventForm } from "./event-form";
import { FlowForm } from "./flow-form";
import { yearSankey } from "./year-sankey";
import { PathDeck } from "../scenarios/path-card";
import { Viewport } from "../../core/layout/viewport";

/** Incomes, expenses and one-off events, and where a year's money goes (a Sankey diagram). */
@Component({
  selector: "wl-cashflow-page",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    Icon,
    PageHeader,
    Dialog,
    FlowForm,
    EventForm,
    Chart,
    SelectField,
    RouterLink,
    PathDeck,
  ],
  template: `
    <wl-page-header
      [title]="t().pages.cashflow.title"
      [lead]="t().pages.cashflow.lead"
      [phoneTitle]="t().pages.cashflow.phoneTitle"
      [phoneLead]="t().pages.cashflow.phoneLead"
    >
      <button
        type="button"
        class="wl-button shrink-0 whitespace-nowrap max-lg:min-h-9 max-lg:text-sm"
        (click)="editFlow(null, 'income')"
      >
        <svg [wlIcon]="icons.Plus" [size]="18"></svg>{{ t().cashflow.addIncome }}
      </button>
      <button
        type="button"
        class="wl-button-quiet shrink-0 whitespace-nowrap max-lg:min-h-9 max-lg:text-sm"
        (click)="editFlow(null, 'expense')"
      >
        <svg [wlIcon]="icons.Plus" [size]="18"></svg>{{ t().cashflow.addExpense }}
      </button>
      <button
        type="button"
        class="wl-button-quiet shrink-0 whitespace-nowrap max-lg:min-h-9 max-lg:text-sm"
        (click)="editEvent(null)"
      >
        <svg [wlIcon]="icons.Plus" [size]="18"></svg>{{ t().cashflow.addEvent }}
      </button>
    </wl-page-header>

    @if (store.household(); as h) {
      @if (year(); as y) {
        <!-- Wide screens: the year's figures, then the diagram. Phones (order classes): the diagram
             first, the paths as swipeable cards, then the figures. -->
        <section aria-labelledby="year-title" class="flex min-w-0 flex-col">
          <div
            class="mb-4 flex items-center justify-between gap-3 lg:flex-wrap lg:items-end lg:gap-4"
          >
            <h2 id="year-title" class="text-lg font-semibold lg:text-xl">
              {{ t().cashflow.yearTitle(y.year) }}
            </h2>
            <div class="w-24 shrink-0 lg:w-40">
              <wl-select-field
                name="year"
                [labelOnPhone]="false"
                [label]="t().common.year"
                [options]="yearOptions()"
                [value]="String(y.year)"
                (valueChange)="chosenYear.set(+$event)"
              />
            </div>
          </div>
          <dl
            class="grid grid-cols-2 gap-2 max-lg:order-4 max-lg:mt-8 sm:grid-cols-3 lg:gap-4 xl:grid-cols-6"
          >
            @for (k of kpis(); track k.label) {
              <div class="wl-panel p-3 lg:p-4">
                <dt class="wl-kpi-label max-lg:text-xs">{{ k.label }}</dt>
                <dd
                  class="num mt-1 text-base font-semibold sm:text-xl"
                  [class.text-negative]="k.negative"
                >
                  {{ fmt.money(k.value, undefined, { whole: true }) }}
                </dd>
                @if (k.note) {
                  <dd class="wl-hint mt-1 max-lg:text-xs">{{ k.note }}</dd>
                }
              </div>
            }
          </dl>
          @if (!h.taxProfile || h.taxProfile === "none") {
            <p class="wl-hint mt-3 max-lg:order-5">
              {{ t().cashflow.netNote }}
              <a class="underline underline-offset-4" [routerLink]="i18n.link('/taxes')">{{
                t().nav.taxes
              }}</a>
            </p>
          }
          <div
            class="max-lg:order-2 lg:mt-4 lg:rounded-panel lg:border lg:border-line lg:bg-surface lg:p-4"
          >
            @if (sankey().links.length > 0) {
              <wl-chart
                [options]="sankeyOptions()"
                [label]="sankeyLabel()"
                [height]="viewport.phone() ? '400px' : '440px'"
              />
            }
            <details class="mt-2">
              <summary class="cursor-pointer py-2 font-semibold">{{ t().common.showData }}</summary>
              <div class="overflow-x-auto">
                <table class="wl-table">
                  <thead>
                    <tr>
                      <th scope="col">{{ t().cashflow.from_ }}</th>
                      <th scope="col">{{ t().cashflow.to_ }}</th>
                      <th scope="col" class="num">{{ t().cashflow.amount }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (l of sankey().rows; track $index) {
                      <tr>
                        <td>{{ l.from }}</td>
                        <td>{{ l.to }}</td>
                        <td class="num">{{ fmt.money(l.value, undefined, { whole: true }) }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </details>
          </div>

          <!-- Phones: the paths as swipeable cards (on wide screens they are on the overview). -->
          @if (store.paths().length > 0) {
            <div class="mt-6 min-w-0 max-lg:order-3 lg:hidden">
              <h2 id="cards-title" class="text-xl font-semibold">{{ t().cashflow.cardsTitle }}</h2>
              <p class="wl-hint mb-3">{{ t().cashflow.cardsHint }}</p>
              <wl-path-deck [label]="t().cashflow.cardsTitle" />
            </div>
          }
        </section>
      }

      @for (group of groups(); track group.kind) {
        <section [attr.aria-labelledby]="group.kind + '-title'" class="mt-10">
          <h2 [id]="group.kind + '-title'" class="mb-3 text-xl font-semibold">{{ group.title }}</h2>
          @if (group.flows.length === 0) {
            <p class="wl-panel p-5 text-ink-2">{{ group.empty }}</p>
          } @else {
            <div class="wl-panel overflow-x-auto">
              <table class="wl-table" [attr.aria-labelledby]="group.kind + '-title'">
                <thead>
                  <tr>
                    <th scope="col">{{ t().common.name }}</th>
                    <th scope="col">{{ t().cashflow.category }}</th>
                    <th scope="col" class="num">{{ t().cashflow.amount }}</th>
                    <th scope="col">{{ t().cashflow.when }}</th>
                    <th scope="col" class="num">{{ t().cashflow.thisYear }}</th>
                    <th scope="col">
                      <span class="sr-only">{{ t().common.actions }}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  @for (f of group.flows; track f.id) {
                    <tr>
                      <th scope="row" class="font-semibold text-ink">
                        {{ f.name }}
                        @if (f.gross) {
                          <span
                            class="ml-1 rounded-sm bg-accent-soft px-1.5 py-0.5 text-xs font-semibold"
                            >{{ t().cashflow.grossBadge }}</span
                          >
                        }
                        @if (f.toAccountId) {
                          <span
                            class="ml-1 rounded-sm bg-surface-2 px-1.5 py-0.5 text-xs font-semibold"
                            >{{ t().cashflow.savedBadge }}</span
                          >
                        }
                      </th>
                      <td class="text-ink-2">{{ categoryLabel(f) }}</td>
                      <td class="num">
                        {{ fmt.money(f.amount, f.currency) }}
                        <span class="text-ink-2">{{
                          f.every === "month" ? t().common.perMonth : t().common.perYear
                        }}</span>
                      </td>
                      <td class="text-ink-2">{{ when(f) }}</td>
                      <td class="num">
                        {{
                          thisYear(f.id) === null
                            ? "—"
                            : fmt.money(thisYear(f.id)!, currency(), { whole: true })
                        }}
                      </td>
                      <td class="text-right whitespace-nowrap">
                        <button
                          type="button"
                          class="wl-icon-button"
                          [attr.aria-label]="t().common.editNamed(f.name)"
                          (click)="editFlow(f, f.kind)"
                        >
                          <svg [wlIcon]="icons.Pencil" [size]="17"></svg>
                        </button>
                        <button
                          type="button"
                          class="wl-icon-button"
                          [attr.aria-label]="t().common.deleteNamed(f.name)"
                          (click)="deleteFlow(f)"
                        >
                          <svg [wlIcon]="icons.Trash2" [size]="17"></svg>
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </section>
      }

      <section aria-labelledby="events-title" class="mt-10">
        <h2 id="events-title" class="mb-3 text-xl font-semibold">{{ t().cashflow.events }}</h2>
        @if (events().length === 0) {
          <p class="wl-panel p-5 text-ink-2">{{ t().cashflow.noEvents }}</p>
        } @else {
          <div class="wl-panel overflow-x-auto">
            <table class="wl-table" aria-labelledby="events-title">
              <thead>
                <tr>
                  <th scope="col">{{ t().common.name }}</th>
                  <th scope="col">{{ t().common.date }}</th>
                  <th scope="col" class="num">{{ t().cashflow.amount }}</th>
                  <th scope="col">
                    <span class="sr-only">{{ t().common.actions }}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                @for (e of events(); track e.id) {
                  <tr>
                    <th scope="row" class="font-semibold text-ink">{{ e.name }}</th>
                    <td>{{ fmt.date(e.date) }}</td>
                    <td class="num" [class.text-negative]="e.amount.startsWith('-')">
                      {{ fmt.money(e.amount, e.currency, { signed: true }) }}
                    </td>
                    <td class="text-right whitespace-nowrap">
                      <button
                        type="button"
                        class="wl-icon-button"
                        [attr.aria-label]="t().common.editNamed(e.name)"
                        (click)="editEvent(e)"
                      >
                        <svg [wlIcon]="icons.Pencil" [size]="17"></svg>
                      </button>
                      <button
                        type="button"
                        class="wl-icon-button"
                        [attr.aria-label]="t().common.deleteNamed(e.name)"
                        (click)="deleteEvent(e)"
                      >
                        <svg [wlIcon]="icons.Trash2" [size]="17"></svg>
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    } @else {
      <p role="status" class="text-ink-2">{{ t().plan.loading }}</p>
    }

    <wl-dialog #flowDialog [title]="flowTitle()" [closeLabel]="t().common.close">
      <wl-flow-form
        #flowForm
        [people]="store.household()?.people ?? []"
        [accounts]="store.household()?.accounts ?? []"
        [defaultCurrency]="currency()"
        [taxable]="taxable()"
        (saved)="saveFlow($event)"
        (cancelled)="flowDialog.close()"
      />
    </wl-dialog>
    <wl-dialog
      #eventDialog
      [title]="editingEvent() ? t().cashflow.editEvent : t().cashflow.addEvent"
      [closeLabel]="t().common.close"
    >
      <wl-event-form
        #eventForm
        [defaultCurrency]="currency()"
        [today]="store.today()"
        (saved)="saveEvent($event)"
        (cancelled)="eventDialog.close()"
      />
    </wl-dialog>
  `,
})
export class CashflowPage {
  protected readonly icons = { Pencil, Plus, Trash2 };
  protected readonly store = inject(PlanStore);
  protected readonly i18n = inject(I18n);
  protected readonly fmt = inject(Format);
  private readonly confirm = inject(Confirm);
  private readonly chartTheme = inject(ChartTheme);
  protected readonly viewport = inject(Viewport);
  protected readonly t = this.i18n.t;
  protected readonly String = String;
  protected readonly currency = this.store.currency;

  private readonly flowDialog = viewChild.required<Dialog>("flowDialog");
  private readonly flowForm = viewChild.required<FlowForm>("flowForm");
  private readonly eventDialog = viewChild.required<Dialog>("eventDialog");
  private readonly eventForm = viewChild.required<EventForm>("eventForm");

  protected readonly flowTitle = signal("");
  protected readonly editingEvent = signal(false);
  protected readonly chosenYear = signal<number | null>(null);

  protected readonly taxable = computed(() => {
    const p = this.store.household()?.taxProfile;
    return !!p && p !== "none";
  });

  protected readonly yearOptions = computed(() =>
    (this.store.projection()?.years ?? []).map((y) => ({
      value: String(y.year),
      label: String(y.year),
    })),
  );

  /** The chosen year, or the first full calendar year of the plan. */
  protected readonly year = computed(() => {
    const proj = this.store.projection();
    if (!proj || proj.years.length === 0) return null;
    const chosen = proj.years.find((y) => y.year === this.chosenYear());
    if (chosen) return chosen;
    const startsInJanuary = this.store.household()?.startDate.slice(5, 7) === "01";
    return proj.years[startsInJanuary ? 0 : 1] ?? proj.years[0]!;
  });

  protected readonly kpis = computed(() => {
    const y = this.year();
    if (!y) return [];
    const c = this.t().cashflow;
    // Saved out of the budget (own savings flows and the PPK withheld from pay), so the cards add up to
    // the income; what the employer pays into PPK on top is named apart.
    const fromBudget = y.income
      .sub(y.taxes)
      .sub(y.expenses)
      .sub(y.debtService)
      .add(y.events)
      .sub(y.netCashFlow);
    const onTop = y.saved.sub(fromBudget);
    const note = onTop.isPositive()
      ? c.savedOnTop(this.fmt.money(onTop, undefined, { whole: true }))
      : "";
    return [
      { label: c.kpiIncome, value: y.income, negative: false, note: "" },
      { label: c.kpiTaxes, value: y.taxes, negative: false, note: "" },
      { label: c.kpiExpenses, value: y.expenses, negative: false, note: "" },
      { label: c.kpiLoans, value: y.debtService, negative: false, note: "" },
      { label: c.kpiSaved, value: fromBudget, negative: false, note },
      { label: c.kpiNet, value: y.netCashFlow, negative: y.netCashFlow.isNegative(), note: "" },
    ];
  });

  protected readonly sankey = computed(() => {
    const y = this.year();
    const h = this.store.household();
    if (!y || !h) return { nodes: [], links: [], rows: [] };
    return yearSankey(
      y,
      h,
      this.chartTheme.palette(),
      this.t().cashflow,
      (kind, category) => this.categoryName(kind, category),
      {
        kindName: (kind) => this.t().kinds.asset[kind],
        mainAccountId: this.store.projection()?.mainAccountId,
      },
      0.04,
      this.viewport.phone(),
    );
  });

  protected readonly sankeyOptions = computed(() => {
    const cur = this.currency();
    const { nodes, links } = this.sankey();
    return sankeyChart(
      this.chartTheme.palette(),
      nodes,
      links,
      (v) => this.fmt.money(v, cur, { whole: true }),
      this.viewport.phone(),
    );
  });

  protected readonly sankeyLabel = computed(() => {
    const y = this.year();
    return y ? this.t().cashflow.sankeyLabel(y.year) : "";
  });

  protected readonly groups = computed(() => {
    const flows = this.store.household()?.flows ?? [];
    const c = this.t().cashflow;
    return [
      {
        kind: "income",
        title: c.incomes,
        empty: c.noIncomes,
        flows: flows.filter((f) => f.kind === "income"),
      },
      {
        kind: "expense",
        title: c.expenses,
        empty: c.noExpenses,
        flows: flows.filter((f) => f.kind === "expense"),
      },
    ];
  });

  protected readonly events = computed(() =>
    [...(this.store.household()?.events ?? [])].sort((a, b) => a.date.localeCompare(b.date)),
  );

  protected thisYear(id: string): number | null {
    const v = this.year()?.flows[id];
    return v === undefined ? null : Number(v);
  }

  protected categoryLabel(f: Flow): string {
    return this.categoryName(f.kind, f.category);
  }

  protected categoryName(kind: Flow["kind"], category: string): string {
    const c = this.t().cashflow;
    const map = (kind === "income" ? c.incomeTypes : c.categories) as Record<string, string>;
    return map[category] ?? category;
  }

  protected when(f: Flow): string {
    const c = this.t().cashflow;
    if (f.from && f.to)
      return c.between(this.fmt.date(f.from, "month"), this.fmt.date(f.to, "month"));
    if (f.from) return c.since(this.fmt.date(f.from, "month"));
    if (f.to) return c.until(this.fmt.date(f.to, "month"));
    return c.always;
  }

  protected editFlow(flow: Flow | null, kind: "income" | "expense"): void {
    const c = this.t().cashflow;
    this.flowTitle.set(
      flow
        ? kind === "income"
          ? c.editIncome
          : c.editExpense
        : kind === "income"
          ? c.addIncome
          : c.addExpense,
    );
    this.flowForm().reset(flow, kind);
    this.flowDialog().open();
  }

  protected saveFlow(flow: Flow): void {
    this.store.upsertFlow(flow);
    this.flowDialog().close();
  }

  protected async deleteFlow(flow: Flow): Promise<void> {
    const c = this.t().common;
    if (await this.confirm.ask(c.delete, c.confirmDelete(flow.name), c.delete)) {
      this.store.removeFlow(flow.id);
    }
  }

  protected editEvent(event: OneOffEvent | null): void {
    this.editingEvent.set(!!event);
    this.eventForm().reset(event);
    this.eventDialog().open();
  }

  protected saveEvent(event: OneOffEvent): void {
    this.store.upsertEvent(event);
    this.eventDialog().close();
  }

  protected async deleteEvent(event: OneOffEvent): Promise<void> {
    const c = this.t().common;
    if (await this.confirm.ask(c.delete, c.confirmDelete(event.name), c.delete)) {
      this.store.removeEvent(event.id);
    }
  }
}
