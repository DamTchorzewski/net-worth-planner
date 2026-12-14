import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  Injectable,
  signal,
  untracked,
  viewChild,
} from "@angular/core";
import { I18n } from "../../core/i18n/i18n";
import { Dialog } from "./dialog";

interface Question {
  title: string;
  message: string;
  confirm: string;
  resolve: (ok: boolean) => void;
}

/** Asks a yes/no question in a modal dialog (the one `<wl-confirm-host>` in the shell shows it). */
@Injectable({ providedIn: "root" })
export class Confirm {
  readonly question = signal<Question | null>(null);

  ask(title: string, message: string, confirm: string): Promise<boolean> {
    this.question()?.resolve(false);
    return new Promise((resolve) => this.question.set({ title, message, confirm, resolve }));
  }

  answer(ok: boolean): void {
    const q = this.question();
    if (!q) return;
    this.question.set(null);
    q.resolve(ok);
  }
}

@Component({
  selector: "wl-confirm-host",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Dialog],
  template: `
    <wl-dialog
      [title]="confirm.question()?.title ?? ''"
      [closeLabel]="t().common.close"
      (closed)="confirm.answer(false)"
    >
      <p>{{ confirm.question()?.message }}</p>
      <div class="mt-6 flex flex-wrap justify-end gap-2">
        <button type="button" class="wl-button-quiet" (click)="dialog().close()">
          {{ t().common.cancel }}
        </button>
        <button type="button" class="wl-button wl-button-danger" (click)="yes()">
          {{ confirm.question()?.confirm }}
        </button>
      </div>
    </wl-dialog>
  `,
})
export class ConfirmHost {
  protected readonly confirm = inject(Confirm);
  protected readonly t = inject(I18n).t;
  protected readonly dialog = viewChild.required(Dialog);
  constructor() {
    // Open the dialog whenever a new question arrives.
    effect(() => {
      if (this.confirm.question()) untracked(() => this.dialog().open());
    });
  }

  protected yes(): void {
    this.confirm.answer(true);
    this.dialog().close();
  }
}
