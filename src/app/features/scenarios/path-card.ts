import {
  ChangeDetectionStrategy,
  Component,
  computed,
  type ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from "@angular/core";
import { Format } from "../../core/format/format";
import { I18n } from "../../core/i18n/i18n";
import { type PlanPath, PlanStore } from "../../core/state/plan.store";

/** The baseline's own name, a forked path's name as the person wrote it. */
export function pathLabel(p: PlanPath, baseline: string): string {
  return p.scenario ? p.name : baseline;
}

/** "Selected", "Baseline" or "Path A"…: the coloured line over a path's name. */
export function pathKicker(
  p: PlanPath,
  selected: boolean,
  t: { selected: string; base: string; letter: (l: string) => string },
): string {
  if (selected) return t.selected;
  return p.slot === 0 ? t.base : t.letter("ABC"[p.slot - 1] ?? "");
}

/**
 * The first milestone of a path: its earliest one-off event inside the plan, otherwise the year it
 * reaches the first goal in the plan's currency; null when it has neither.
 */
export function pathMilestone(
  p: PlanPath,
  goalLabel: (name: string) => string,
): { label: string; year: number } | null {
  const years = new Set(p.projection.years.map((y) => y.year));
  const event = [...p.household.events]
    .sort((a, b) => a.date.localeCompare(b.date))
    .find((e) => years.has(Number(e.date.slice(0, 4))));
  if (event) return { label: event.name, year: Number(event.date.slice(0, 4)) };
  const goal = p.household.goals.find((g) => g.currency === p.household.baseCurrency);
  if (!goal) return null;
  const target = Number(goal.target);
  const reached = p.projection.years.find((y) => y.netWorth.toNumber() >= target);
  return reached ? { label: goalLabel(goal.name), year: reached.year } : null;
}

/** One path in short: kicker, name, note, net worth at the end, difference and first milestone. */
@Component({
  selector: "wl-path-card",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (compact()) {
      <!-- The overview's and the phone's short card, as in the concepts: label, name, the value at the
           end, the first milestone. -->
      <article
        class="wl-path-card wl-path-card-compact flex flex-col"
        [class.is-selected]="selected()"
        [style.--path]="'var(--wl-s' + (path().slot + 1) + ')'"
        [attr.aria-labelledby]="'card-' + idPrefix() + path().id"
      >
        <h3 [id]="'card-' + idPrefix() + path().id" class="min-w-0">
          <span class="wl-path-kicker block text-sm">{{ kicker() }}</span>
          <span class="line-clamp-2 block text-sm text-ink-2">{{ name() }}</span>
        </h3>
        @if (last(); as l) {
          <p class="num mt-2 text-2xl font-semibold tracking-tight">
            <span class="sr-only">{{ t().dashboard.endValue(l.year) }}:</span>
            {{ fmt.compactMoney(l.netWorth.toNumber(), store.currency()) }}
          </p>
        }
        @if (milestone(); as m) {
          <p class="mt-auto min-w-0 pt-2">
            <span
              class="wl-chip wl-chip-path max-w-full truncate"
              [title]="m.label + ' (' + m.year + ')'"
              >{{ m.label }} ({{ m.year }})</span
            >
          </p>
        }
      </article>
    } @else {
      <article
        class="wl-path-card flex flex-col"
        [class.is-selected]="selected()"
        [style.--path]="'var(--wl-s' + (path().slot + 1) + ')'"
        [attr.aria-labelledby]="'card-' + idPrefix() + path().id"
      >
        <p class="wl-path-kicker">{{ kicker() }}</p>
        <h3
          [id]="'card-' + idPrefix() + path().id"
          class="mt-0.5 flex items-center gap-2 font-semibold"
        >
          <svg width="22" height="8" aria-hidden="true" class="shrink-0">
            <line
              x1="1"
              y1="4"
              x2="21"
              y2="4"
              [attr.stroke]="'var(--wl-s' + (path().slot + 1) + ')'"
              stroke-width="3"
              stroke-linecap="round"
              [attr.stroke-dasharray]="dash()"
            />
          </svg>
          <span class="min-w-0 truncate">{{ name() }}</span>
        </h3>
        @if (path().note) {
          <p class="mt-1 line-clamp-2 text-sm text-ink-2">{{ path().note }}</p>
        }
        @if (last(); as l) {
          <p class="mt-3 text-sm text-ink-2">{{ t().dashboard.endValue(l.year) }}</p>
          <p class="num text-2xl font-semibold tracking-tight">
            {{ fmt.money(l.netWorth, undefined, { whole: true }) }}
          </p>
        }
        @if (path().comparison; as c) {
          <p
            class="num mt-1 text-sm"
            [class.text-positive]="c.end.difference > 0"
            [class.text-negative]="c.end.difference < 0"
          >
            {{ fmt.money(c.end.difference, undefined, { whole: true, signed: true }) }}
            {{ t().scenarios.vsBaseline }}
          </p>
        }
        @if (milestone(); as m) {
          <p class="mt-auto pt-3">
            <span class="wl-chip wl-chip-path">{{ m.label }} ({{ m.year }})</span>
          </p>
        }
      </article>
    }
  `,
  host: { class: "block h-full" },
})
export class PathCard {
  readonly path = input.required<PlanPath>();
  readonly selected = input(false);
  /** Keeps heading ids unique when the same path has a card twice on a page. */
  readonly idPrefix = input("");
  /** The short card of the overview and the phone's deck. */
  readonly compact = input(false);
  protected readonly fmt = inject(Format);
  protected readonly store = inject(PlanStore);
  protected readonly t = inject(I18n).t;

  protected readonly name = computed(() => pathLabel(this.path(), this.t().dashboard.baseline));
  protected readonly kicker = computed(() =>
    pathKicker(this.path(), this.selected(), {
      selected: this.t().dashboard.selectedPath,
      base: this.t().dashboard.basePath,
      letter: this.t().scenarios.pathLetter,
    }),
  );
  protected readonly last = computed(() => this.path().projection.years.at(-1) ?? null);
  protected readonly milestone = computed(() =>
    pathMilestone(this.path(), this.t().dashboard.goalPin),
  );
  protected readonly dash = computed(() => ["", "6 4", "2 4", "8 4 2 4"][this.path().slot] || null);
}

/**
 * The paths as cards in one row that scrolls sideways and snaps to a card (the phone's cash flow tab),
 * with a dot per card that shows where you are and jumps there.
 */
@Component({
  selector: "wl-path-deck",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PathCard],
  template: `
    <div
      #track
      class="wl-deck"
      tabindex="0"
      role="region"
      [attr.aria-label]="label()"
      (scroll)="onScroll()"
    >
      @for (p of store.paths(); track p.id) {
        <div class="wl-deck-item">
          <wl-path-card
            [path]="p"
            [selected]="p.id === store.selected()?.id"
            [compact]="true"
            idPrefix="deck-"
          />
        </div>
      }
    </div>
    @if (store.paths().length > 1) {
      <div class="mt-3 flex justify-center gap-1">
        @for (p of store.paths(); track p.id; let i = $index) {
          <button
            type="button"
            class="wl-dot"
            [class.is-current]="i === current()"
            [attr.aria-current]="i === current() ? 'true' : null"
            [attr.aria-label]="t().cashflow.showCard(name(p))"
            (click)="show(i)"
          ></button>
        }
      </div>
    }
  `,
  host: { class: "block" },
})
export class PathDeck {
  readonly label = input.required<string>();
  protected readonly store = inject(PlanStore);
  protected readonly t = inject(I18n).t;
  protected readonly current = signal(0);
  private readonly track = viewChild.required<ElementRef<HTMLElement>>("track");

  protected name(p: PlanPath): string {
    return pathLabel(p, this.t().dashboard.baseline);
  }

  protected onScroll(): void {
    const el = this.track().nativeElement;
    const first = el.firstElementChild as HTMLElement | null;
    if (!first) return;
    const last = this.store.paths().length - 1;
    // The last cards can never reach the start of the row: at the end of the row, the last one is current.
    if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 2) {
      this.current.set(last);
      return;
    }
    const step = first.offsetWidth + 12;
    this.current.set(Math.max(0, Math.min(last, Math.round(el.scrollLeft / step))));
  }

  protected show(i: number): void {
    const card = this.track().nativeElement.children[i] as HTMLElement | undefined;
    card?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
    this.current.set(i);
  }
}
