import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
  signal,
} from "@angular/core";
import { CURRENCY_CODES, type CurrencyCode, type OneOffEvent } from "@engine/index";
import { I18n } from "../../core/i18n/i18n";
import { newId } from "../../core/state/ids";
import {
  amountForInput,
  focusFirstInvalid,
  parseAmount,
  SelectField,
  TextField,
} from "../../shared/ui/fields";

/** A one-off event: an inheritance in, a car or a wedding out. */
@Component({
  selector: "wl-event-form",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextField, SelectField],
  template: `
    <form novalidate (submit)="submit($event)" class="grid gap-4 sm:grid-cols-2">
      <wl-text-field
        class="sm:col-span-2"
        name="name"
        [label]="t().common.name"
        [(value)]="name"
        [error]="shown('name')"
      />
      <wl-select-field
        name="direction"
        [label]="t().cashflow.direction"
        [options]="directionOptions()"
        [(value)]="direction"
      />
      <wl-text-field
        name="date"
        type="date"
        [label]="t().common.date"
        [(value)]="date"
        [error]="shown('date')"
      />
      <wl-text-field
        name="amount"
        inputmode="decimal"
        [label]="t().cashflow.amount"
        [(value)]="amount"
        [error]="shown('amount')"
      />
      <wl-select-field
        name="currency"
        [label]="t().common.currency"
        [options]="currencyOptions"
        [(value)]="currency"
      />
      @if (submitted() && errorCount() > 0) {
        <p role="alert" class="wl-error sm:col-span-2">
          {{ t().common.errors.fixErrors(errorCount()) }}
        </p>
      }
      <div class="flex flex-wrap justify-end gap-2 sm:col-span-2">
        <button type="button" class="wl-button-quiet" (click)="cancelled.emit()">
          {{ t().common.cancel }}
        </button>
        <button type="submit" class="wl-button">{{ t().common.save }}</button>
      </div>
    </form>
  `,
})
export class EventForm {
  private readonly i18n = inject(I18n);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly t = this.i18n.t;

  readonly defaultCurrency = input<CurrencyCode>("PLN");
  readonly today = input("2026-01-01");
  readonly saved = output<OneOffEvent>();
  readonly cancelled = output();

  private editingId: string | null = null;
  protected readonly name = signal("");
  protected readonly direction = signal("out");
  protected readonly date = signal("");
  protected readonly amount = signal("");
  protected readonly currency = signal("PLN");
  protected readonly submitted = signal(false);
  protected readonly currencyOptions = CURRENCY_CODES.map((c) => ({ value: c, label: c }));
  protected readonly directionOptions = computed(() => [
    { value: "out", label: this.t().cashflow.eventOut },
    { value: "in", label: this.t().cashflow.eventIn },
  ]);

  private readonly errors = computed(() => {
    const e = this.t().common.errors;
    const v = parseAmount(this.amount());
    return {
      name: this.name().trim() ? null : e.required,
      date: /^\d{4}-\d{2}-\d{2}$/.test(this.date()) ? null : e.date,
      amount: !this.amount().trim()
        ? e.required
        : v === null
          ? e.number
          : Number(v) <= 0
            ? e.positive
            : null,
    };
  });
  protected readonly errorCount = computed(
    () => Object.values(this.errors()).filter(Boolean).length,
  );

  protected shown(field: keyof ReturnType<typeof this.errors>): string | null {
    return this.submitted() ? this.errors()[field] : null;
  }

  reset(event: OneOffEvent | null): void {
    const out = !event || event.amount.startsWith("-");
    this.editingId = event?.id ?? null;
    this.name.set(event?.name ?? "");
    this.direction.set(out ? "out" : "in");
    this.date.set(event?.date ?? this.today());
    this.amount.set(amountForInput(event?.amount.replace(/^-/, ""), this.i18n.locale()));
    this.currency.set(event?.currency ?? this.defaultCurrency());
    this.submitted.set(false);
  }

  protected submit(e: Event): void {
    e.preventDefault();
    this.submitted.set(true);
    if (this.errorCount() > 0) {
      focusFirstInvalid(this.host.nativeElement);
      return;
    }
    const value = parseAmount(this.amount())!;
    this.saved.emit({
      id: this.editingId ?? newId("ev"),
      name: this.name().trim(),
      date: this.date(),
      amount: this.direction() === "out" ? `-${value}` : value,
      currency: this.currency() as CurrencyCode,
    });
  }
}
