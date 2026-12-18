import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  signal,
} from "@angular/core";
import { Info } from "lucide";
import { Icon } from "./icon";

let nextId = 0;

/**
 * A small "i" button that opens a short explanation under it: the long sentences of a panel, kept out
 * of the way until someone asks. A disclosure (aria-expanded), so it works by touch, mouse and keyboard;
 * Escape or a click elsewhere closes it.
 */
@Component({
  selector: "wl-info",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <button
      type="button"
      class="inline-grid size-7 place-items-center rounded-full text-ink-2 hover:bg-surface-2 hover:text-ink"
      [attr.aria-label]="label()"
      [attr.aria-expanded]="open()"
      [attr.aria-controls]="open() ? id : null"
      (click)="open.set(!open())"
    >
      <svg [wlIcon]="icon" [size]="16"></svg>
    </button>
    <!-- Rendered only while open, so the sentence is not read twice around the figures it explains. -->
    @if (open()) {
      <div
        [id]="id"
        role="note"
        [class]="'wl-info-bubble ' + (align() === 'end' ? 'right-0' : 'left-1/2 -translate-x-1/2')"
        [attr.data-testid]="testId() || null"
      >
        {{ text() }}
      </div>
    }
  `,
  host: {
    class: "relative inline-flex align-middle",
    "(document:keydown.escape)": "open.set(false)",
    "(document:click)": "outside($event)",
  },
})
export class InfoTip {
  /** The button's name ("About the goal"). */
  readonly label = input.required<string>();
  readonly text = input.required<string>();
  /** Where the bubble hangs: centred under the button, or flush with its right edge. */
  readonly align = input<"center" | "end">("center");
  readonly testId = input<string>();

  protected readonly icon = Info;
  protected readonly id = `wl-info-${nextId++}`;
  protected readonly open = signal(false);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);

  protected outside(e: Event): void {
    if (this.open() && !this.host.nativeElement.contains(e.target as Node)) this.open.set(false);
  }
}
