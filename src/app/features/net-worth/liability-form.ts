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
import {
  type Account,
  CURRENCY_CODES,
  type CurrencyCode,
  type Liability,
  LIABILITY_KINDS,
  type LiabilityKind,
} from "@engine/index";
import { I18n } from "../../core/i18n/i18n";
import { newId } from "../../core/state/ids";
import {
  amountForInput,
  focusFirstInvalid,
  parseAmount,
  SelectField,
  TextField,
} from "../../shared/ui/fields";

/**
 * The fields of a liability: a plain balance (a card, a private loan) or a loan with a schedule, which
 * the projection and the Loans page then follow month by month.
 */
@Component({
  selector: "wl-liability-form",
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
        name="kind"
        [label]="t().netWorth.kind"
        [options]="kindOptions()"
        [(value)]="kind"
      />
      <wl-select-field
        name="currency"
        [label]="t().common.currency"
        [options]="currencyOptions"
        [(value)]="currency"
      />
      <label class="flex min-h-10 items-center gap-3 sm:col-span-2">
        <input
          type="checkbox"
          class="size-5 accent-(--wl-accent)"
          name="isLoan"
          [checked]="isLoan()"
          (change)="isLoan.set($any($event.target).checked)"
        />
        <span class="font-semibold">{{ t().netWorth.isLoan }}</span>
      </label>
      @if (isLoan()) {
        <wl-text-field
          name="principal"
          inputmode="decimal"
          [label]="t().netWorth.principal"
          [(value)]="principal"
          [error]="shown('principal')"
        />
        <wl-text-field
          name="annualRate"
          inputmode="decimal"
          [label]="t().netWorth.annualRateField"
          [(value)]="annualRate"
          [error]="shown('annualRate')"
        />
        <wl-text-field
          name="months"
          inputmode="numeric"
          [label]="t().netWorth.months"
          [(value)]="months"
          [error]="shown('months')"
        />
        <wl-text-field
          name="startDate"
          type="date"
          [label]="t().netWorth.payoutDate"
          [(value)]="startDate"
          [error]="shown('startDate')"
        />
        <wl-select-field
          name="type"
          [label]="t().netWorth.instalmentType"
          [options]="typeOptions()"
          [(value)]="type"
        />
        <wl-select-field
          name="interest"
          [label]="t().netWorth.interestMethod"
          [options]="interestOptions()"
          [(value)]="interest"
        />
      } @else {
        <wl-text-field
          name="balance"
          inputmode="decimal"
          [label]="t().netWorth.plainBalance"
          [(value)]="balance"
          [error]="shown('balance')"
        />
      }
      @if (assets().length > 0) {
        <wl-select-field
          name="securedBy"
          [label]="t().netWorth.securedBy"
          [options]="securedOptions()"
          [(value)]="securedBy"
        />
      }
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
export class LiabilityForm {
  private readonly i18n = inject(I18n);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly t = this.i18n.t;

  readonly assets = input<readonly Account[]>([]);
  readonly defaultCurrency = input<CurrencyCode>("PLN");
  readonly today = input("2026-01-01");
  readonly saved = output<Liability>();
  readonly cancelled = output();

  private editing: Liability | null = null;
  protected readonly name = signal("");
  protected readonly kind = signal<string>("mortgage");
  protected readonly currency = signal<string>("PLN");
  protected readonly isLoan = signal(true);
  protected readonly balance = signal("");
  protected readonly principal = signal("");
  protected readonly annualRate = signal("");
  protected readonly months = signal("");
  protected readonly startDate = signal("");
  protected readonly type = signal<string>("equal");
  protected readonly interest = signal<string>("30/360");
  protected readonly securedBy = signal("");
  protected readonly submitted = signal(false);

  protected readonly currencyOptions = CURRENCY_CODES.map((c) => ({ value: c, label: c }));
  protected readonly kindOptions = computed(() =>
    LIABILITY_KINDS.map((k) => ({ value: k, label: this.t().kinds.liability[k] })),
  );
  protected readonly typeOptions = computed(() => [
    { value: "equal", label: this.t().netWorth.equal },
    { value: "decreasing", label: this.t().netWorth.decreasing },
  ]);
  protected readonly interestOptions = computed(() => [
    { value: "30/360", label: this.t().netWorth.interest30 },
    { value: "actual/365", label: this.t().netWorth.interestActual },
  ]);
  protected readonly securedOptions = computed(() => [
    { value: "", label: this.t().common.none },
    ...this.assets().map((a) => ({ value: a.id, label: a.name })),
  ]);

  private readonly errors = computed(() => {
    const e = this.t().common.errors;
    const amount = (text: string, positive: boolean) => {
      if (!text.trim()) return e.required;
      const v = parseAmount(text);
      if (v === null) return e.number;
      if (v.startsWith("-")) return e.nonNegative;
      if (positive && Number(v) === 0) return e.positive;
      return null;
    };
    const loan = this.isLoan();
    const rate = parseAmount(this.annualRate());
    const months = Number(this.months());
    return {
      name: this.name().trim() ? null : e.required,
      balance: loan ? null : amount(this.balance(), false),
      principal: loan ? amount(this.principal(), true) : null,
      annualRate: !loan
        ? null
        : !this.annualRate().trim()
          ? e.required
          : rate === null
            ? e.number
            : Number(rate) < 0 || Number(rate) > 100
              ? e.range(0, 100)
              : null,
      months: !loan
        ? null
        : !this.months().trim()
          ? e.required
          : !Number.isInteger(months)
            ? e.integer
            : months < 1 || months > 1200
              ? e.range(1, 1200)
              : null,
      startDate: loan && !/^\d{4}-\d{2}-\d{2}$/.test(this.startDate()) ? e.date : null,
    };
  });
  protected readonly errorCount = computed(
    () => Object.values(this.errors()).filter(Boolean).length,
  );

  protected shown(field: keyof ReturnType<typeof this.errors>): string | null {
    return this.submitted() ? this.errors()[field] : null;
  }

  reset(liability: Liability | null): void {
    const locale = this.i18n.locale();
    const loan = liability?.loan;
    this.editing = liability;
    this.name.set(liability?.name ?? "");
    this.kind.set(liability?.kind ?? "mortgage");
    this.currency.set(liability?.currency ?? this.defaultCurrency());
    this.isLoan.set(liability ? !!loan : true);
    this.balance.set(amountForInput(liability?.balance, locale));
    this.principal.set(amountForInput(loan?.principal, locale));
    this.annualRate.set(amountForInput(loan?.annualRate, locale));
    this.months.set(loan ? String(loan.months) : "");
    this.startDate.set(loan?.startDate ?? this.today());
    this.type.set(loan?.type ?? "equal");
    this.interest.set(loan?.interest ?? "30/360");
    this.securedBy.set(liability?.securedBy ?? "");
    this.submitted.set(false);
  }

  protected submit(event: Event): void {
    event.preventDefault();
    this.submitted.set(true);
    if (this.errorCount() > 0) {
      focusFirstInvalid(this.host.nativeElement);
      return;
    }
    const previous = this.editing?.loan;
    this.saved.emit({
      id: this.editing?.id ?? newId("debt"),
      name: this.name().trim(),
      kind: this.kind() as LiabilityKind,
      currency: this.currency() as CurrencyCode,
      balance: this.isLoan() ? "0" : parseAmount(this.balance())!,
      securedBy: this.securedBy() || undefined,
      loan: this.isLoan()
        ? {
            principal: parseAmount(this.principal())!,
            annualRate: parseAmount(this.annualRate())!,
            months: Number(this.months()),
            type: this.type() as "equal" | "decreasing",
            startDate: this.startDate(),
            interest: this.interest() as "30/360" | "actual/365",
            // Rate changes and overpayments are kept; the Loans page edits them.
            rateChanges: previous?.rateChanges ?? [],
            overpayments: previous?.overpayments ?? [],
            recurringOverpayment: previous?.recurringOverpayment,
          }
        : undefined,
    });
  }
}
