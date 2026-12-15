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
import { LucidePencil, LucidePlus, LucideTrash2 } from "@lucide/angular";
import { Format } from "../../core/format/format";
import { I18n } from "../../core/i18n/i18n";
import { PlanStore } from "../../core/state/plan.store";
import { Chart } from "../../shared/charts/chart";
import { ChartTheme } from "../../shared/charts/chart-theme";
import { type SankeyLink, type SankeyNode, sankeyChart } from "../../shared/charts/options";
import { Confirm } from "../../shared/ui/confirm";
import { Dialog } from "../../shared/ui/dialog";
import { SelectField } from "../../shared/ui/fields";
import { PageHeader } from "../../shared/ui/page-header";
import { EventForm } from "./event-form";
import { FlowForm } from "./flow-form";

/** Incomes, expenses and one-off events, and where a year's money goes (a Sankey diagram). */
@Component({
  selector: "wl-cashflow-page",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    PageHeader,
    Dialog,
    FlowForm,
    EventForm,
    Chart,
    SelectField,
    RouterLink,
    LucidePlus,
    LucidePencil,
    LucideTrash2,
  ],
  template: `
    <wl-page-header [title]="t().pages.cashflow.title" [lead]="t().pages.cashflow.lead">
      <button type="button" class="wl-button" (click)="editFlow(null, 'income')">
        <svg lucidePlus [size]="18" aria-hidden="true"></svg>{{ t().cashflow.addIncome }}
      </button>
      <button type="button" class="wl-button-quiet" (click)="editFlow(null, 'expense')">
        <svg lucidePlus [size]="18" aria-hidden="true"></svg>{{ t().cashflow.addExpense }}
      </button>
      <button type="button" class="wl-button-quiet" (click)="editEvent(null)">
        <svg lucidePlus [size]="18" aria-hidden="true"></svg>{{ t().cashflow.addEvent }}
      </button>
    </wl-page-header>

    @if (store.household(); as h) {
      @if (year(); as y) {
        <section aria-labelledby="year-title">
          <div class="mb-4 flex flex-wrap items-end justify-between gap-4">
            <h2 id="year-title" class="text-xl font-semibold">
              {{ t().cashflow.yearTitle(y.year) }}
            </h2>
            <div class="w-40">
              <wl-select-field
                name="year"
                [label]="t().common.year"
                [options]="yearOptions()"
                [value]="String(y.year)"
                (valueChange)="chosenYear.set(+$event)"
              />
            </div>
          </div>
          <dl class="grid gap-4 sm:grid-cols-3 xl:grid-cols-6">
            @for (k of kpis(); track k.label) {
              <div class="wl-panel p-4">
                <dt class="wl-kpi-label">{{ k.label }}</dt>
                <dd class="num mt-1 text-xl font-semibold" [class.text-negative]="k.negative">
                  {{ fmt.money(k.value, undefined, { whole: true }) }}
                </dd>
              </div>
            }
          </dl>
          @if (!h.taxProfile || h.taxProfile === "none") {
            <p class="wl-hint mt-3">
              {{ t().cashflow.netNote }}
              <a class="underline underline-offset-4" [routerLink]="i18n.link('/taxes')">{{
                t().nav.taxes
              }}</a>
            </p>
          }
          <div class="wl-panel mt-4 p-4">
            @if (sankey().links.length > 0) {
              <wl-chart [options]="sankeyOptions()" [label]="sankeyLabel()" height="440px" />
            }
            <details class="mt-2">
              <summary class="cursor-pointer py-2 font-semibold">{{ t().common.showData }}</summary>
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
            </details>
          </div>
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
                          <svg lucidePencil [size]="17" aria-hidden="true"></svg>
                        </button>
                        <button
                          type="button"
                          class="wl-icon-button"
                          [attr.aria-label]="t().common.deleteNamed(f.name)"
                          (click)="deleteFlow(f)"
                        >
                          <svg lucideTrash2 [size]="17" aria-hidden="true"></svg>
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
                        <svg lucidePencil [size]="17" aria-hidden="true"></svg>
                      </button>
                      <button
                        type="button"
                        class="wl-icon-button"
                        [attr.aria-label]="t().common.deleteNamed(e.name)"
                        (click)="deleteEvent(e)"
                      >
                        <svg lucideTrash2 [size]="17" aria-hidden="true"></svg>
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
  protected readonly store = inject(PlanStore);
  protected readonly i18n = inject(I18n);
  protected readonly fmt = inject(Format);
  private readonly confirm = inject(Confirm);
  private readonly chartTheme = inject(ChartTheme);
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
    return [
      { label: c.kpiIncome, value: y.income, negative: false },
      { label: c.kpiTaxes, value: y.taxes, negative: false },
      { label: c.kpiExpenses, value: y.expenses, negative: false },
      { label: c.kpiLoans, value: y.debtService, negative: false },
      { label: c.kpiSaved, value: y.saved, negative: false },
      { label: c.kpiNet, value: y.netCashFlow, negative: y.netCashFlow.isNegative() },
    ];
  });

  protected readonly sankey = computed(() => {
    const y = this.year();
    const h = this.store.household();
    const p = this.chartTheme.palette();
    const c = this.t().cashflow;
    const nodes: SankeyNode[] = [];
    const links: SankeyLink[] = [];
    if (!y || !h)
      return { nodes, links, rows: [] as { from: string; to: string; value: number }[] };
    const add = (key: string, label: string, color: string) => {
      if (!nodes.some((n) => n.key === key)) nodes.push({ key, label, color });
    };
    const amount = (id: string) => Number(y.flows[id] ?? 0);
    add("budget", c.budget, p.ink2);
    for (const f of h.flows) {
      if (f.kind !== "income" || amount(f.id) <= 0) continue;
      add(`in:${f.id}`, f.name, p.accent);
      links.push({ source: `in:${f.id}`, target: "budget", value: amount(f.id) });
    }
    let eventsIn = 0;
    let eventsOut = 0;
    for (const e of h.events) {
      if (Number(e.date.slice(0, 4)) !== y.year) continue;
      const v = Number(e.amount);
      if (v > 0) eventsIn += v;
      else eventsOut -= v;
    }
    // One-off events were converted to the base currency by the projection; the split keeps the sum.
    const scale = eventsIn - eventsOut !== 0 ? y.events.toNumber() / (eventsIn - eventsOut) : 1;
    if (eventsIn > 0) {
      add("events-in", c.eventsIn, p.accent);
      links.push({ source: "events-in", target: "budget", value: eventsIn * scale });
    }
    const net = y.netCashFlow.toNumber();
    if (net < 0) {
      add("from-savings", c.fromSavings, p.warning);
      links.push({ source: "from-savings", target: "budget", value: -net });
    }
    const out = (key: string, label: string, color: string, value: number) => {
      if (value <= 0) return;
      add(key, label, color);
      links.push({ source: "budget", target: key, value });
    };
    out("taxes", c.kpiTaxes, p.negative, y.taxes.toNumber());
    const byCategory = new Map<string, number>();
    let ownSavings = 0;
    for (const f of h.flows) {
      if (f.kind !== "expense") continue;
      if (f.toAccountId) ownSavings += amount(f.id);
      else byCategory.set(f.category, (byCategory.get(f.category) ?? 0) + amount(f.id));
    }
    for (const [category, value] of [...byCategory].sort((a, b) => b[1] - a[1])) {
      out(`cat:${category}`, this.categoryName("expense", category), p.scenarios[1], value);
    }
    out("loans", c.kpiLoans, p.scenarios[2], y.debtService.toNumber());
    out("events-out", c.eventsOut, p.scenarios[3], eventsOut * scale);
    // Own savings flows and the PPK contribution withheld from pay.
    out("saved", c.kpiSaved, p.accent, ownSavings + y.withheld.toNumber());
    out("surplus", c.surplus, p.accent, net);
    const label = (key: string) => nodes.find((n) => n.key === key)?.label ?? key;
    return {
      nodes,
      links,
      rows: links.map((l) => ({ from: label(l.source), to: label(l.target), value: l.value })),
    };
  });

  protected readonly sankeyOptions = computed(() => {
    const cur = this.currency();
    const { nodes, links } = this.sankey();
    return sankeyChart(this.chartTheme.palette(), nodes, links, (v) =>
      this.fmt.money(v, cur, { whole: true }),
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

  private categoryName(kind: Flow["kind"], category: string): string {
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
