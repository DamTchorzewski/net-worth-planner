import { Viewport } from "../../core/layout/viewport";
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  viewChild,
} from "@angular/core";
import { RouterLink } from "@angular/router";
import { type Flow, type Liability, type OneOffEvent, parseIsoDate } from "@engine/index";
import { GitFork, Pencil, Plus, RotateCcw, Trash2 } from "lucide";
import { Icon } from "../../shared/ui/icon";
import { Format } from "../../core/format/format";
import { I18n } from "../../core/i18n/i18n";
import { BASELINE, type PlanPath, PlanStore } from "../../core/state/plan.store";
import { Chart } from "../../shared/charts/chart";
import { ChartTheme } from "../../shared/charts/chart-theme";
import { Confirm } from "../../shared/ui/confirm";
import { Dialog } from "../../shared/ui/dialog";
import { amountForInput, parseAmount, TextField } from "../../shared/ui/fields";
import { PageHeader } from "../../shared/ui/page-header";
import { EventForm } from "../cashflow/event-form";
import { FlowForm } from "../cashflow/flow-form";
import { pathsChart, slotLetter } from "./paths-chart";

type Status = "same" | "changed" | "added" | "removed";
interface Row<T> {
  item: T;
  status: Status;
}

/** The multiverse: fork the plan into up to three paths, change what differs, compare them. */
@Component({
  selector: "wl-scenarios-page",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, PageHeader, Chart, Dialog, FlowForm, EventForm, TextField, RouterLink],
  template: `
    <wl-page-header [title]="t().pages.scenarios.title" [lead]="t().pages.scenarios.lead">
      <button type="button" class="wl-button" [disabled]="!store.canFork()" (click)="fork()">
        <svg [wlIcon]="icons.GitFork" [size]="18"></svg>
        {{ s().fork }}
      </button>
    </wl-page-header>
    @if (!store.canFork()) {
      <p class="wl-hint -mt-4 mb-6">{{ s().limit }}</p>
    }

    @if (store.paths().length > 0) {
      <div
        role="group"
        [attr.aria-label]="t().dashboard.scenarioSwitch"
        class="wl-switcher wl-switcher-scroll mb-6"
      >
        @for (p of store.paths(); track p.id) {
          <button
            type="button"
            class="wl-switcher-item"
            [class.is-selected]="p.id === store.selected()?.id"
            [attr.aria-pressed]="p.id === store.selected()?.id"
            [style.--swatch]="'var(--wl-s' + (p.slot + 1) + ')'"
            (click)="store.selectPath(p.id)"
          >
            <span class="wl-swatch" aria-hidden="true"></span>
            {{ label(p) }}
          </button>
        }
      </div>

      <section aria-labelledby="paths-chart-title" class="wl-panel p-3 lg:p-5">
        <h2 id="paths-chart-title" class="mb-2 text-lg font-semibold">{{ s().chartTitle }}</h2>
        <wl-chart [options]="chart()" [label]="chartLabel()" height="400px" />
        <details class="mt-2">
          <summary class="cursor-pointer py-2 text-sm font-semibold">
            {{ t().common.showData }}
          </summary>
          <div
            class="max-h-[28rem] overflow-auto"
            tabindex="0"
            role="region"
            [attr.aria-label]="s().chartTitle"
          >
            <table class="wl-table">
              <thead class="sticky top-0 bg-surface">
                <tr>
                  <th scope="col">{{ t().common.year }}</th>
                  @for (p of store.paths(); track p.id) {
                    <th scope="col" class="num">{{ label(p) }}</th>
                  }
                </tr>
              </thead>
              <tbody>
                @for (y of years(); track y; let i = $index) {
                  <tr>
                    <th scope="row" class="font-normal">{{ y }}</th>
                    @for (p of store.paths(); track p.id) {
                      <td class="num">
                        {{ money(p.projection.years[i]?.netWorth?.toNumber()) }}
                      </td>
                    }
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </details>
      </section>

      @if (store.paths().length > 1) {
        <section aria-labelledby="compare-title" class="mt-8">
          <h2 id="compare-title" class="mb-3 text-xl font-semibold">{{ s().compareTitle }}</h2>
          <div
            class="wl-panel overflow-x-auto"
            tabindex="0"
            role="region"
            [attr.aria-label]="s().compareTitle"
          >
            <table class="wl-table" data-testid="compare-table">
              <thead>
                <tr>
                  <th scope="col">{{ s().path }}</th>
                  @for (h of horizons(); track h) {
                    <th scope="col" class="num">{{ s().inYears(h) }}</th>
                  }
                  <th scope="col">{{ s().crossing }}</th>
                </tr>
              </thead>
              <tbody>
                @for (p of store.paths(); track p.id) {
                  <tr>
                    <th scope="row">
                      <span class="inline-flex items-center gap-2">
                        <svg width="22" height="8" aria-hidden="true" class="shrink-0">
                          <line
                            x1="1"
                            y1="4"
                            x2="21"
                            y2="4"
                            [attr.stroke]="'var(--wl-s' + (p.slot + 1) + ')'"
                            stroke-width="3"
                            stroke-linecap="round"
                            [attr.stroke-dasharray]="dash(p.slot)"
                          />
                        </svg>
                        {{ label(p) }}
                      </span>
                    </th>
                    @for (h of horizons(); track h; let i = $index) {
                      <td class="num">
                        @if (p.comparison?.at?.[i]; as a) {
                          {{ money(a.path) }}
                          <span
                            class="block text-xs"
                            [class.text-positive]="a.difference > 0"
                            [class.text-negative]="a.difference < 0"
                          >
                            {{ signed(a.difference) }}
                            <span class="sr-only">{{ s().vsBaseline }}</span>
                          </span>
                        } @else {
                          {{ money(p.projection.years[h - 1]?.netWorth?.toNumber()) }}
                        }
                      </td>
                    }
                    <td class="text-sm">
                      @if (p.comparison; as c) {
                        @for (x of c.crossings; track x.year) {
                          <span class="block">{{
                            x.ahead ? s().pullsAhead(x.year) : s().fallsBehind(x.year)
                          }}</span>
                        }
                        @if (c.crossings.length === 0) {
                          <span class="text-ink-2">{{ s().noCrossing }}</span>
                        }
                      } @else {
                        <span class="text-ink-2">—</span>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }

      <section class="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4" [attr.aria-label]="s().path">
        @for (p of store.paths(); track p.id) {
          <article
            class="wl-path-card flex flex-col"
            [style.--path]="'var(--wl-s' + (p.slot + 1) + ')'"
            [attr.aria-labelledby]="'card-' + p.id"
          >
            <h3 [id]="'card-' + p.id" class="font-semibold">{{ label(p) }}</h3>
            <p class="mt-1 text-sm text-ink-2">
              {{ p.scenario ? p.note || s().changes(changeCount(p)) : s().baselineNote }}
            </p>
            @if (p.projection.years.at(-1); as last) {
              <p class="mt-3 text-xs text-ink-2">{{ s().endValue(last.year) }}</p>
              <p class="num text-2xl font-semibold tracking-tight">
                {{ money(last.netWorth.toNumber()) }}
              </p>
            }
            <div class="mt-auto flex flex-wrap gap-2 pt-4">
              @if (p.scenario) {
                <span class="wl-chip">{{ s().changes(changeCount(p)) }}</span>
                <span class="grow"></span>
                <button
                  type="button"
                  class="wl-icon-button"
                  [attr.aria-label]="s().editPath(label(p))"
                  (click)="edit(p.id)"
                >
                  <svg [wlIcon]="icons.Pencil" [size]="17"></svg>
                </button>
                <button
                  type="button"
                  class="wl-icon-button"
                  [attr.aria-label]="s().deletePath(label(p))"
                  (click)="removePath(p)"
                >
                  <svg [wlIcon]="icons.Trash2" [size]="17"></svg>
                </button>
              } @else {
                <a class="wl-chip" [routerLink]="i18n.link('/cashflow')">{{ t().nav.cashflow }}</a>
                <a class="wl-chip" [routerLink]="i18n.link('/net-worth')">{{ t().nav.netWorth }}</a>
              }
            </div>
          </article>
        }
      </section>

      @if (editing(); as p) {
        <section
          aria-labelledby="editor-title"
          class="wl-panel mt-8 p-5"
          [style.border-color]="'var(--wl-s' + (p.slot + 1) + ')'"
        >
          <h2 id="editor-title" class="text-xl font-semibold" tabindex="-1" #editorTitle>
            {{ s().editorTitle(label(p)) }}
          </h2>

          <form class="mt-4 grid gap-4 md:grid-cols-3" (submit)="saveDetails($event, p)" novalidate>
            <wl-text-field [label]="s().nameLabel" [(value)]="nameText" [error]="nameError()" />
            <wl-text-field [label]="s().noteLabel" [(value)]="noteText" />
            <wl-text-field
              [label]="s().inflationLabel"
              [(value)]="inflationText"
              inputmode="decimal"
              [hint]="s().inflationHint(baseInflation())"
              [error]="inflationError()"
            />
            <div class="flex items-center gap-3 md:col-span-3">
              <button type="submit" class="wl-button">{{ s().saveDetails }}</button>
              <p role="status" class="text-sm text-positive">{{ savedNote() }}</p>
            </div>
          </form>

          <h3
            class="mt-8 mb-2 flex flex-wrap items-center justify-between gap-2 text-lg font-semibold"
          >
            {{ s().flowsTitle }}
            <span class="flex gap-2">
              <button type="button" class="wl-button-quiet" (click)="editFlow(null, 'income')">
                <svg [wlIcon]="icons.Plus" [size]="16"></svg>{{ t().cashflow.addIncome }}
              </button>
              <button type="button" class="wl-button-quiet" (click)="editFlow(null, 'expense')">
                <svg [wlIcon]="icons.Plus" [size]="16"></svg>{{ t().cashflow.addExpense }}
              </button>
            </span>
          </h3>
          <ul class="divide-y divide-line" data-testid="path-flows">
            @for (r of flowRows(); track r.item.id) {
              <li
                class="flex flex-wrap items-center gap-x-3 gap-y-1 py-2"
                [class.opacity-70]="r.status === 'removed'"
              >
                <span class="min-w-0 grow">
                  <span class="font-medium" [class.line-through]="r.status === 'removed'">{{
                    r.item.name
                  }}</span>
                  <span class="num ml-2 text-sm text-ink-2">
                    {{ fmt.money(r.item.amount, r.item.currency) }}
                    {{ r.item.every === "month" ? t().common.perMonth : t().common.perYear }}
                  </span>
                </span>
                <span class="wl-chip" [class.wl-chip-strong]="r.status !== 'same'">{{
                  statusLabel(r.status)
                }}</span>
                <span class="flex">
                  @if (r.status !== "removed") {
                    <button
                      type="button"
                      class="wl-icon-button"
                      [attr.aria-label]="t().common.editNamed(r.item.name)"
                      (click)="editFlow(r.item, r.item.kind)"
                    >
                      <svg [wlIcon]="icons.Pencil" [size]="17"></svg>
                    </button>
                    <button
                      type="button"
                      class="wl-icon-button"
                      [attr.aria-label]="s().removeNamed(r.item.name)"
                      (click)="remove('flows', r.item.id)"
                    >
                      <svg [wlIcon]="icons.Trash2" [size]="17"></svg>
                    </button>
                  }
                  @if (r.status === "changed" || r.status === "removed") {
                    <button
                      type="button"
                      class="wl-icon-button"
                      [attr.aria-label]="s().revertNamed(r.item.name)"
                      (click)="revert('flows', r.item.id)"
                    >
                      <svg [wlIcon]="icons.RotateCcw" [size]="17"></svg>
                    </button>
                  }
                </span>
              </li>
            } @empty {
              <li class="py-2 text-ink-2">{{ s().emptyFlows }}</li>
            }
          </ul>

          <h3
            class="mt-8 mb-2 flex flex-wrap items-center justify-between gap-2 text-lg font-semibold"
          >
            {{ s().eventsTitle }}
            <button type="button" class="wl-button-quiet" (click)="editEvent(null)">
              <svg [wlIcon]="icons.Plus" [size]="16"></svg>{{ t().cashflow.addEvent }}
            </button>
          </h3>
          <ul class="divide-y divide-line" data-testid="path-events">
            @for (r of eventRows(); track r.item.id) {
              <li
                class="flex flex-wrap items-center gap-x-3 gap-y-1 py-2"
                [class.opacity-70]="r.status === 'removed'"
              >
                <span class="min-w-0 grow">
                  <span class="font-medium" [class.line-through]="r.status === 'removed'">{{
                    r.item.name
                  }}</span>
                  <span class="num ml-2 text-sm text-ink-2">
                    {{ fmt.date(r.item.date) }} ·
                    {{ fmt.money(r.item.amount, r.item.currency, { signed: true }) }}
                  </span>
                </span>
                <span class="wl-chip" [class.wl-chip-strong]="r.status !== 'same'">{{
                  statusLabel(r.status)
                }}</span>
                <span class="flex">
                  @if (r.status !== "removed") {
                    <button
                      type="button"
                      class="wl-icon-button"
                      [attr.aria-label]="t().common.editNamed(r.item.name)"
                      (click)="editEvent(r.item)"
                    >
                      <svg [wlIcon]="icons.Pencil" [size]="17"></svg>
                    </button>
                    <button
                      type="button"
                      class="wl-icon-button"
                      [attr.aria-label]="s().removeNamed(r.item.name)"
                      (click)="remove('events', r.item.id)"
                    >
                      <svg [wlIcon]="icons.Trash2" [size]="17"></svg>
                    </button>
                  }
                  @if (r.status === "changed" || r.status === "removed") {
                    <button
                      type="button"
                      class="wl-icon-button"
                      [attr.aria-label]="s().revertNamed(r.item.name)"
                      (click)="revert('events', r.item.id)"
                    >
                      <svg [wlIcon]="icons.RotateCcw" [size]="17"></svg>
                    </button>
                  }
                </span>
              </li>
            } @empty {
              <li class="py-2 text-ink-2">{{ s().emptyEvents }}</li>
            }
          </ul>

          @if (loanRows().length > 0) {
            <h3 class="mt-8 mb-2 text-lg font-semibold">{{ s().loansTitle }}</h3>
            <ul class="divide-y divide-line">
              @for (r of loanRows(); track r.item.id) {
                <li class="flex flex-wrap items-end gap-3 py-3">
                  <form
                    class="flex flex-wrap items-end gap-3"
                    (submit)="saveOverpayment($event, r.item)"
                    novalidate
                  >
                    <wl-text-field
                      class="w-64"
                      [label]="s().overpayLabel(r.item.name)"
                      [value]="overpaymentText(r.item)"
                      (valueChange)="overpayDraft.set({ id: r.item.id, text: $event })"
                      inputmode="decimal"
                      [hint]="s().overpayHint"
                    />
                    <button type="submit" class="wl-button-quiet mb-6">
                      {{ s().overpaySave }}
                    </button>
                  </form>
                  <span class="wl-chip mb-7" [class.wl-chip-strong]="r.status !== 'same'">{{
                    statusLabel(r.status)
                  }}</span>
                </li>
              }
            </ul>
          }
        </section>
      }
    } @else {
      <p role="status" class="text-ink-2">{{ t().plan.loading }}</p>
    }

    <wl-dialog #flowDialog [title]="flowTitle()" [closeLabel]="t().common.close">
      <wl-flow-form
        #flowForm
        [people]="store.household()?.people ?? []"
        [accounts]="editing()?.household?.accounts ?? []"
        [defaultCurrency]="store.currency()"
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
        [defaultCurrency]="store.currency()"
        [today]="store.today()"
        (saved)="saveEvent($event)"
        (cancelled)="eventDialog.close()"
      />
    </wl-dialog>
  `,
})
export class ScenariosPage {
  protected readonly icons = { GitFork, Pencil, Plus, RotateCcw, Trash2 };
  protected readonly store = inject(PlanStore);
  protected readonly i18n = inject(I18n);
  protected readonly fmt = inject(Format);
  private readonly confirm = inject(Confirm);
  private readonly chartTheme = inject(ChartTheme);
  private readonly viewport = inject(Viewport);
  protected readonly t = this.i18n.t;
  protected readonly s = computed(() => this.t().scenarios);

  private readonly flowDialog = viewChild.required<Dialog>("flowDialog");
  private readonly flowForm = viewChild.required<FlowForm>("flowForm");
  private readonly eventDialog = viewChild.required<Dialog>("eventDialog");
  private readonly eventForm = viewChild.required<EventForm>("eventForm");

  protected readonly editingId = signal<string | null>(null);
  protected readonly flowTitle = signal("");
  protected readonly editingEvent = signal(false);
  protected readonly nameText = signal("");
  protected readonly noteText = signal("");
  protected readonly inflationText = signal("");
  protected readonly nameError = signal<string | null>(null);
  protected readonly inflationError = signal<string | null>(null);
  protected readonly savedNote = signal("");
  protected readonly overpayDraft = signal<{ id: string; text: string } | null>(null);

  protected readonly editing = computed(
    () => this.store.paths().find((p) => p.id === this.editingId() && p.scenario) ?? null,
  );

  protected readonly years = computed(
    () => this.store.paths()[0]?.projection.years.map((y) => y.year) ?? [],
  );

  protected readonly horizons = computed(() => {
    const n = this.years().length;
    return [5, 10, 20].filter((h) => h <= n);
  });

  protected readonly taxable = computed(() => {
    const profile = this.editing()?.household.taxProfile;
    return !!profile && profile !== "none";
  });

  protected readonly baseInflation = computed(() =>
    this.fmt.percent(this.store.household()?.assumptions.inflation ?? "0"),
  );

  protected readonly chart = computed(() => {
    const cur = this.store.currency();
    return pathsChart(
      this.store.paths(),
      this.store.selected()?.id ?? BASELINE,
      this.chartTheme.palette(),
      (p) => this.label(p),
      {
        axis: (v) => this.fmt.compactMoney(v, cur),
        value: (v) => this.fmt.money(v, cur, { whole: true }),
      },
      { legend: !this.viewport.phone() },
    );
  });

  protected readonly chartLabel = computed(() =>
    this.s().chartLabel(this.store.paths().length, this.years().length),
  );

  protected readonly flowRows = computed(() => this.rows<Flow>("flows", (h) => h.flows));
  protected readonly eventRows = computed(() =>
    [...this.rows<OneOffEvent>("events", (h) => h.events)].sort((a, b) =>
      a.item.date.localeCompare(b.item.date),
    ),
  );
  protected readonly loanRows = computed(() =>
    this.rows<Liability>("liabilities", (h) => h.liabilities).filter(
      (r) => r.status !== "removed" && !!r.item.loan,
    ),
  );

  private rows<T extends { id: string }>(
    collection: "flows" | "events" | "liabilities",
    pick: (h: PlanPath["household"]) => readonly T[],
  ): Row<T>[] {
    const p = this.editing();
    const base = this.store.paths()[0];
    if (!p?.scenario || !base) return [];
    const baseItems = pick(base.household);
    const baseIds = new Set(baseItems.map((x) => x.id));
    const changed = new Set((p.scenario.upserts[collection] as { id: string }[]).map((x) => x.id));
    const removed = new Set(p.scenario.removed[collection]);
    const rows: Row<T>[] = pick(p.household).map((item) => ({
      item,
      status: !baseIds.has(item.id) ? "added" : changed.has(item.id) ? "changed" : "same",
    }));
    for (const item of baseItems) if (removed.has(item.id)) rows.push({ item, status: "removed" });
    return rows;
  }

  protected label(p: PlanPath): string {
    return p.scenario ? p.name : this.s().baseline;
  }

  protected changeCount(p: PlanPath): number {
    const sc = p.scenario;
    if (!sc) return 0;
    let n = 0;
    for (const c of ["accounts", "liabilities", "flows", "events"] as const)
      n += sc.upserts[c].length + sc.removed[c].length;
    if (sc.assumptions.inflation !== undefined) n++;
    if (sc.assumptions.taxRate !== undefined) n++;
    if (sc.taxProfile !== undefined) n++;
    return n;
  }

  protected statusLabel(status: Status): string {
    const s = this.s();
    return status === "same"
      ? s.statusSame
      : status === "changed"
        ? s.statusChanged
        : status === "added"
          ? s.statusAdded
          : s.statusRemoved;
  }

  protected dash(slot: number): string | null {
    return ["", "6 4", "2 4", "8 4 2 4"][slot] || null;
  }

  protected money(v: number | undefined): string {
    return v === undefined ? "—" : this.fmt.money(v, this.store.currency(), { whole: true });
  }

  protected signed(v: number): string {
    return this.fmt.money(v, this.store.currency(), { whole: true, signed: true });
  }

  protected fork(): void {
    const n = (this.store.household()?.scenarios.length ?? 0) + 1;
    const id = this.store.forkPath(this.s().newName(slotLetter(n)));
    if (id) {
      this.store.selectPath(id);
      this.edit(id);
    }
  }

  protected edit(id: string): void {
    const sc = this.store.household()?.scenarios.find((x) => x.id === id);
    if (!sc) return;
    this.editingId.set(id);
    this.nameText.set(sc.name);
    this.noteText.set(sc.note);
    this.inflationText.set(amountForInput(sc.assumptions.inflation, this.i18n.locale()));
    this.nameError.set(null);
    this.inflationError.set(null);
    this.savedNote.set("");
    this.overpayDraft.set(null);
    // After the editor renders: move focus to its heading, which also scrolls it into view.
    setTimeout(() => {
      const heading = document.getElementById("editor-title");
      heading?.scrollIntoView({ block: "start" });
      heading?.focus({ preventScroll: true });
    });
  }

  protected async removePath(p: PlanPath): Promise<void> {
    const c = this.t().common;
    if (await this.confirm.ask(c.delete, c.confirmDelete(p.name), c.delete)) {
      if (this.editingId() === p.id) this.editingId.set(null);
      this.store.removePath(p.id);
    }
  }

  protected saveDetails(event: Event, p: PlanPath): void {
    event.preventDefault();
    const name = this.nameText().trim();
    const inflationRaw = this.inflationText().trim();
    const inflation = inflationRaw === "" ? undefined : parseAmount(inflationRaw);
    const errors = this.t().common.errors;
    this.nameError.set(name ? null : errors.required);
    this.inflationError.set(inflation === null ? errors.number : null);
    if (!name || inflation === null || !p.scenario) {
      this.savedNote.set("");
      return;
    }
    this.store.updatePath(p.id, {
      name,
      note: this.noteText().trim(),
      assumptions: { ...p.scenario.assumptions, inflation },
    });
    this.savedNote.set(this.s().saved);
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
    const id = this.editingId();
    if (id) this.store.pathUpsert(id, "flows", flow);
    this.flowDialog().close();
  }

  protected editEvent(event: OneOffEvent | null): void {
    this.editingEvent.set(!!event);
    this.eventForm().reset(event);
    this.eventDialog().open();
  }

  protected saveEvent(event: OneOffEvent): void {
    const id = this.editingId();
    if (id) this.store.pathUpsert(id, "events", event);
    this.eventDialog().close();
  }

  protected remove(collection: "flows" | "events", itemId: string): void {
    const id = this.editingId();
    if (id) this.store.pathRemove(id, collection, itemId);
  }

  protected revert(collection: "flows" | "events" | "liabilities", itemId: string): void {
    const id = this.editingId();
    if (id) this.store.pathRevert(id, collection, itemId);
  }

  protected overpaymentText(l: Liability): string {
    const draft = this.overpayDraft();
    if (draft?.id === l.id) return draft.text;
    return amountForInput(l.loan?.recurringOverpayment?.amount, this.i18n.locale());
  }

  protected saveOverpayment(event: Event, l: Liability): void {
    event.preventDefault();
    const id = this.editingId();
    const h = this.store.household();
    if (!id || !h || !l.loan) return;
    const amount = parseAmount(this.overpaymentText(l) || "0");
    if (amount === null) return;
    this.overpayDraft.set(null);
    const base = h.liabilities.find((x) => x.id === l.id);
    if (Number(amount) <= 0) {
      this.store.pathRevert(id, "liabilities", l.id);
      return;
    }
    // The overpayment starts with the instalment of the plan's first month.
    const start = parseIsoDate(l.loan.startDate);
    const plan = parseIsoDate(h.startDate);
    const fromMonth = Math.max(1, (plan.y - start.y) * 12 + (plan.m - start.m) + 1);
    const source = base ?? l;
    this.store.pathUpsert(id, "liabilities", {
      ...source,
      loan: {
        ...source.loan!,
        recurringOverpayment: { amount, fromMonth, mode: "shorter" },
      },
    });
  }
}
