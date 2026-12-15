import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  input,
  output,
  viewChild,
} from "@angular/core";
import { X } from "lucide";
import { Icon } from "./icon";

/**
 * A modal dialog on the native <dialog>: named by its title, focus moves in on open, Escape closes,
 * the browser returns focus to the control that opened it.
 */
@Component({
  selector: "wl-dialog",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <dialog
      #dialog
      [attr.aria-labelledby]="titleId"
      (close)="closed.emit()"
      class="m-auto w-[min(36rem,calc(100vw-1.5rem))] max-w-none rounded-panel border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/45"
    >
      <div class="flex items-center justify-between gap-4 border-b border-line px-5 py-3">
        <h2 [id]="titleId" class="text-xl font-semibold">{{ title() }}</h2>
        <button
          type="button"
          class="inline-flex size-10 items-center justify-center rounded-control hover:bg-surface-2"
          [attr.aria-label]="closeLabel()"
          (click)="close()"
        >
          <svg [wlIcon]="icons.X" [size]="20"></svg>
        </button>
      </div>
      <div class="max-h-[75dvh] overflow-y-auto px-5 py-4"><ng-content /></div>
    </dialog>
  `,
})
export class Dialog {
  protected readonly icons = { X };
  private static next = 0;
  readonly title = input.required<string>();
  readonly closeLabel = input.required<string>();
  readonly closed = output();
  protected readonly titleId = `wl-dialog-${Dialog.next++}`;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>("dialog");

  open(): void {
    const el = this.dialog().nativeElement;
    if (!el.open) el.showModal();
  }

  close(): void {
    this.dialog().nativeElement.close();
  }
}
