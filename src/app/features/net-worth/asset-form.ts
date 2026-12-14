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
  ASSET_KINDS,
  type AssetKind,
  CURRENCY_CODES,
  type CurrencyCode,
  type Person,
  WRAPPERS,
  type Wrapper,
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

/** The fields of an asset (an account, an investment, a flat). Emits the account when valid. */
@Component({
  selector: "wl-asset-form",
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
      <wl-text-field
        name="balance"
        inputmode="decimal"
        [label]="t().netWorth.balance"
        [(value)]="balance"
        [error]="shown('balance')"
      />
      <wl-text-field
        name="annualReturn"
        inputmode="decimal"
        [label]="t().netWorth.annualReturn"
        [hint]="t().netWorth.annualReturnHint"
        [(value)]="annualReturn"
        [error]="shown('annualReturn')"
      />
      <wl-select-field
        name="wrapper"
        [label]="t().netWorth.wrapper"
        [hint]="t().netWorth.wrapperHint"
        [options]="wrapperOptions()"
        [(value)]="wrapper"
      />
      @if (people().length > 0) {
        <wl-select-field
          name="owner"
          [label]="t().netWorth.owner"
          [options]="ownerOptions()"
          [(value)]="ownerId"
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
export class AssetForm {
  private readonly i18n = inject(I18n);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly t = this.i18n.t;

  readonly people = input<readonly Person[]>([]);
  readonly defaultCurrency = input<CurrencyCode>("PLN");
  readonly saved = output<Account>();
  readonly cancelled = output();

  private editingId: string | null = null;
  protected readonly name = signal("");
  protected readonly kind = signal<string>("cash");
  protected readonly wrapper = signal<string>("none");
  protected readonly currency = signal<string>("PLN");
  protected readonly balance = signal("");
  protected readonly annualReturn = signal("0");
  protected readonly ownerId = signal("");
  protected readonly submitted = signal(false);

  protected readonly currencyOptions = CURRENCY_CODES.map((c) => ({ value: c, label: c }));
  protected readonly kindOptions = computed(() =>
    ASSET_KINDS.map((k) => ({ value: k, label: this.t().kinds.asset[k] })),
  );
  protected readonly wrapperOptions = computed(() =>
    WRAPPERS.map((w) => ({ value: w, label: this.t().kinds.wrapper[w] })),
  );
  protected readonly ownerOptions = computed(() => [
    { value: "", label: this.t().netWorth.ownerShared },
    ...this.people().map((p) => ({ value: p.id, label: p.name })),
  ]);

  private readonly errors = computed(() => {
    const e = this.t().common.errors;
    const balance = parseAmount(this.balance());
    const ret = parseAmount(this.annualReturn() || "0");
    return {
      name: this.name().trim() ? null : e.required,
      balance: !this.balance().trim()
        ? e.required
        : balance === null
          ? e.number
          : balance.startsWith("-")
            ? e.nonNegative
            : null,
      annualReturn:
        ret === null ? e.number : Math.abs(Number(ret)) > 100 ? e.range(-100, 100) : null,
    };
  });
  protected readonly errorCount = computed(
    () => Object.values(this.errors()).filter(Boolean).length,
  );

  protected shown(field: keyof ReturnType<typeof this.errors>): string | null {
    return this.submitted() ? this.errors()[field] : null;
  }

  /** Fills the form for a new asset (null) or an existing one. */
  reset(account: Account | null): void {
    const locale = this.i18n.locale();
    this.editingId = account?.id ?? null;
    this.name.set(account?.name ?? "");
    this.kind.set(account?.kind ?? "cash");
    this.wrapper.set(account?.wrapper ?? "none");
    this.currency.set(account?.currency ?? this.defaultCurrency());
    this.balance.set(amountForInput(account?.balance, locale));
    this.annualReturn.set(amountForInput(account?.annualReturn ?? "0", locale));
    this.ownerId.set(account?.ownerId ?? "");
    this.submitted.set(false);
  }

  protected submit(event: Event): void {
    event.preventDefault();
    this.submitted.set(true);
    if (this.errorCount() > 0) {
      focusFirstInvalid(this.host.nativeElement);
      return;
    }
    this.saved.emit({
      id: this.editingId ?? newId("acc"),
      name: this.name().trim(),
      kind: this.kind() as AssetKind,
      wrapper: this.wrapper() as Wrapper,
      currency: this.currency() as CurrencyCode,
      balance: parseAmount(this.balance())!,
      annualReturn: parseAmount(this.annualReturn() || "0")!,
      ownerId: this.ownerId() || undefined,
    });
  }
}
