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
  EXPENSE_CATEGORIES,
  type Flow,
  INCOME_TYPES,
  type Person,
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

/** An income or an expense: amount, rhythm, dates, growth, and for incomes how they are taxed. */
@Component({
  selector: "wl-flow-form",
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
        name="category"
        [label]="income() ? t().cashflow.incomeType : t().cashflow.category"
        [options]="categoryOptions()"
        [(value)]="category"
      />
      <wl-select-field
        name="every"
        [label]="t().cashflow.every"
        [options]="everyOptions()"
        [(value)]="every"
      />
      <wl-text-field
        name="amount"
        inputmode="decimal"
        [label]="income() && gross() ? t().cashflow.amountGross : t().cashflow.amount"
        [(value)]="amount"
        [error]="shown('amount')"
      />
      <wl-select-field
        name="currency"
        [label]="t().common.currency"
        [options]="currencyOptions"
        [(value)]="currency"
      />
      <wl-text-field
        name="from"
        type="date"
        [label]="t().cashflow.from"
        [note]="t().common.optional"
        [hint]="t().cashflow.fromHint"
        [(value)]="from"
      />
      <wl-text-field
        name="to"
        type="date"
        [label]="t().cashflow.to"
        [note]="t().common.optional"
        [(value)]="to"
        [error]="shown('to')"
      />
      <wl-select-field
        name="growth"
        [label]="t().cashflow.growth"
        [options]="growthOptions()"
        [(value)]="growth"
      />
      @if (growth() === "fixed") {
        <wl-text-field
          name="growthRate"
          inputmode="decimal"
          [label]="t().cashflow.growthRate"
          [(value)]="growthRate"
          [error]="shown('growthRate')"
        />
      }
      @if (people().length > 0) {
        <wl-select-field
          name="owner"
          [label]="t().netWorth.owner"
          [options]="ownerOptions()"
          [(value)]="ownerId"
        />
      }
      @if (!income() && accounts().length > 0) {
        <wl-select-field
          name="toAccount"
          [label]="t().cashflow.toAccount"
          [hint]="t().cashflow.toAccountHint"
          [options]="accountOptions()"
          [(value)]="toAccountId"
        />
      }
      @if (income() && taxable()) {
        <label class="flex min-h-10 items-center gap-3 sm:col-span-2">
          <input
            type="checkbox"
            class="size-5 accent-(--wl-accent)"
            name="gross"
            [checked]="gross()"
            (change)="gross.set($any($event.target).checked)"
          />
          <span
            ><span class="font-semibold">{{ t().cashflow.gross }}</span>
            <span class="block text-sm text-ink-2">{{ t().cashflow.grossHint }}</span></span
          >
        </label>
        @if (gross() && category() === "employment") {
          <label class="flex min-h-10 items-center gap-3 sm:col-span-2">
            <input
              type="checkbox"
              class="size-5 accent-(--wl-accent)"
              name="ppk"
              [checked]="ppk()"
              (change)="ppk.set($any($event.target).checked)"
            />
            <span
              ><span class="font-semibold">{{ t().cashflow.ppk }}</span>
              <span class="block text-sm text-ink-2">{{ t().cashflow.ppkHint }}</span></span
            >
          </label>
        }
        @if (gross() && category() === "b2b") {
          <fieldset
            class="grid gap-4 rounded-control border border-line p-4 sm:col-span-2 sm:grid-cols-2"
          >
            <legend class="px-1 font-semibold">{{ t().cashflow.business }}</legend>
            <wl-select-field
              name="form"
              [label]="t().cashflow.form"
              [options]="formOptions()"
              [(value)]="form"
            />
            @if (form() === "lump") {
              <wl-select-field
                name="lumpRate"
                [label]="t().cashflow.lumpRate"
                [options]="lumpOptions"
                [(value)]="lumpRate"
              />
            } @else {
              <wl-text-field
                name="costShare"
                inputmode="decimal"
                [label]="t().cashflow.costShare"
                [(value)]="costShare"
                [error]="shown('costShare')"
              />
            }
            <wl-select-field
              class="sm:col-span-2"
              name="zus"
              [label]="t().cashflow.zus"
              [options]="zusOptions()"
              [(value)]="zus"
            />
          </fieldset>
        }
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
export class FlowForm {
  private readonly i18n = inject(I18n);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly t = this.i18n.t;

  readonly people = input<readonly Person[]>([]);
  readonly accounts = input<readonly Account[]>([]);
  readonly defaultCurrency = input<CurrencyCode>("PLN");
  /** A tax profile is on, so a gross income makes sense. */
  readonly taxable = input(false);
  readonly saved = output<Flow>();
  readonly cancelled = output();

  private editingId: string | null = null;
  protected readonly income = signal(true);
  protected readonly name = signal("");
  protected readonly category = signal("employment");
  protected readonly amount = signal("");
  protected readonly currency = signal("PLN");
  protected readonly every = signal("month");
  protected readonly from = signal("");
  protected readonly to = signal("");
  protected readonly growth = signal("inflation");
  protected readonly growthRate = signal("0");
  protected readonly ownerId = signal("");
  protected readonly toAccountId = signal("");
  protected readonly gross = signal(false);
  protected readonly ppk = signal(false);
  protected readonly form = signal("linear");
  protected readonly lumpRate = signal("12");
  protected readonly zus = signal("full");
  protected readonly costShare = signal("0");
  protected readonly submitted = signal(false);

  protected readonly currencyOptions = CURRENCY_CODES.map((c) => ({ value: c, label: c }));
  protected readonly lumpOptions = ["2", "3", "5.5", "8.5", "10", "12", "14", "15", "17"].map(
    (r) => ({
      value: r,
      label: `${r.replace(".", this.i18n.locale() === "pl" ? "," : ".")} %`,
    }),
  );
  protected readonly categoryOptions = computed(() =>
    this.income()
      ? INCOME_TYPES.map((c) => ({ value: c as string, label: this.t().cashflow.incomeTypes[c] }))
      : EXPENSE_CATEGORIES.map((c) => ({
          value: c as string,
          label: this.t().cashflow.categories[c],
        })),
  );
  protected readonly everyOptions = computed(() => [
    { value: "month", label: this.t().cashflow.monthly },
    { value: "year", label: this.t().cashflow.yearly },
  ]);
  protected readonly growthOptions = computed(() => [
    { value: "inflation", label: this.t().cashflow.growthInflation },
    { value: "fixed", label: this.t().cashflow.growthFixed },
    { value: "none", label: this.t().cashflow.growthNone },
  ]);
  protected readonly ownerOptions = computed(() => [
    { value: "", label: this.t().netWorth.ownerShared },
    ...this.people().map((p) => ({ value: p.id, label: p.name })),
  ]);
  protected readonly accountOptions = computed(() => [
    { value: "", label: this.t().cashflow.spent },
    ...this.accounts().map((a) => ({ value: a.id, label: a.name })),
  ]);
  protected readonly formOptions = computed(() => [
    { value: "linear", label: this.t().taxes.forms.linear },
    { value: "lump", label: this.t().taxes.forms.lump },
    { value: "scale", label: this.t().taxes.forms.scale },
  ]);
  protected readonly zusOptions = computed(() => [
    { value: "full", label: this.t().taxes.zus.full },
    { value: "preferential", label: this.t().taxes.zus.preferential },
    { value: "none", label: this.t().taxes.zus.none },
  ]);

  private readonly errors = computed(() => {
    const e = this.t().common.errors;
    const amount = parseAmount(this.amount());
    const rate = parseAmount(this.growthRate() || "0");
    const cost = parseAmount(this.costShare() || "0");
    return {
      name: this.name().trim() ? null : e.required,
      amount: !this.amount().trim()
        ? e.required
        : amount === null
          ? e.number
          : amount.startsWith("-")
            ? e.nonNegative
            : null,
      growthRate:
        this.growth() !== "fixed"
          ? null
          : rate === null
            ? e.number
            : Math.abs(Number(rate)) > 50
              ? e.range(-50, 50)
              : null,
      costShare:
        cost === null ? e.number : Number(cost) < 0 || Number(cost) > 100 ? e.range(0, 100) : null,
      to:
        this.from() && this.to() && this.to() < this.from() ? this.t().cashflow.toBeforeFrom : null,
    };
  });
  protected readonly errorCount = computed(
    () => Object.values(this.errors()).filter(Boolean).length,
  );

  protected shown(field: keyof ReturnType<typeof this.errors>): string | null {
    return this.submitted() ? this.errors()[field] : null;
  }

  /** Fills the form for a new income/expense (flow null) or an existing flow. */
  reset(flow: Flow | null, kind: "income" | "expense"): void {
    const locale = this.i18n.locale();
    this.editingId = flow?.id ?? null;
    this.income.set((flow?.kind ?? kind) === "income");
    this.name.set(flow?.name ?? "");
    this.category.set(flow?.category ?? (kind === "income" ? "employment" : "living"));
    this.amount.set(amountForInput(flow?.amount, locale));
    this.currency.set(flow?.currency ?? this.defaultCurrency());
    this.every.set(flow?.every ?? "month");
    this.from.set(flow?.from ?? "");
    this.to.set(flow?.to ?? "");
    this.growth.set(flow?.growth ?? "inflation");
    this.growthRate.set(amountForInput(flow?.growthRate ?? "0", locale));
    this.ownerId.set(flow?.ownerId ?? "");
    this.toAccountId.set(flow?.toAccountId ?? "");
    this.gross.set(flow ? flow.gross : this.taxable());
    this.ppk.set(flow?.ppk ?? false);
    this.form.set(flow?.business?.form ?? "linear");
    this.lumpRate.set(flow?.business?.lumpRate ?? "12");
    this.zus.set(flow?.business?.zus ?? "full");
    this.costShare.set(amountForInput(flow?.business?.costShare ?? "0", locale));
    this.submitted.set(false);
  }

  protected submit(event: Event): void {
    event.preventDefault();
    this.submitted.set(true);
    if (this.errorCount() > 0) {
      focusFirstInvalid(this.host.nativeElement);
      return;
    }
    const income = this.income();
    const gross = income && this.gross();
    this.saved.emit({
      id: this.editingId ?? newId(income ? "in" : "out"),
      name: this.name().trim(),
      kind: income ? "income" : "expense",
      category: this.category(),
      amount: parseAmount(this.amount())!,
      currency: this.currency() as CurrencyCode,
      every: this.every() as "month" | "year",
      from: this.from() || undefined,
      to: this.to() || undefined,
      growth: this.growth() as Flow["growth"],
      growthRate: this.growth() === "fixed" ? parseAmount(this.growthRate() || "0")! : "0",
      ownerId: this.ownerId() || undefined,
      accountId: undefined,
      toAccountId: !income ? this.toAccountId() || undefined : undefined,
      gross,
      ppk: gross && this.category() === "employment" && this.ppk(),
      business:
        gross && this.category() === "b2b"
          ? {
              form: this.form() as "linear" | "lump" | "scale",
              lumpRate: this.lumpRate(),
              zus: this.zus() as "full" | "preferential" | "none",
              costShare: parseAmount(this.costShare() || "0")!,
            }
          : undefined,
    });
  }
}
