import { ChangeDetectionStrategy, Component, computed, input, model } from "@angular/core";

let nextId = 0;

/**
 * A labelled text input with an optional hint and an error linked by `aria-describedby`. Amounts use
 * `type="text"` with `inputmode="decimal"`, so "1 234,56" can be typed the Polish way and is read by
 * `parseAmount()`.
 */
@Component({
  selector: "wl-text-field",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wl-field">
      <label [for]="id">
        {{ label() }}
        @if (note()) {
          <span class="font-normal text-ink-2">({{ note() }})</span>
        }
      </label>
      <input
        [id]="id"
        class="wl-input"
        [type]="type()"
        [attr.inputmode]="inputmode()"
        [attr.autocomplete]="autocomplete()"
        [attr.min]="min()"
        [attr.max]="max()"
        [value]="value()"
        (input)="value.set($any($event.target).value)"
        [attr.aria-invalid]="error() ? 'true' : null"
        [attr.aria-describedby]="describedBy()"
        [attr.data-field]="name()"
      />
      @if (hint()) {
        <p [id]="id + '-hint'" class="wl-hint">{{ hint() }}</p>
      }
      @if (error()) {
        <p [id]="id + '-error'" class="wl-error">{{ error() }}</p>
      }
    </div>
  `,
})
export class TextField {
  readonly label = input.required<string>();
  readonly value = model<string>("");
  readonly name = input<string>();
  readonly type = input<"text" | "date" | "number" | "month" | "password">("text");
  readonly inputmode = input<"decimal" | "numeric" | "text" | null>(null);
  readonly autocomplete = input<string>("off");
  readonly min = input<string | number | null>(null);
  readonly max = input<string | number | null>(null);
  readonly hint = input<string | null>(null);
  readonly error = input<string | null>(null);
  /** A short note after the label, e.g. "optional". */
  readonly note = input<string | null>(null);
  protected readonly id = `wl-field-${nextId++}`;
  protected readonly describedBy = computed(
    () =>
      [this.hint() ? `${this.id}-hint` : null, this.error() ? `${this.id}-error` : null]
        .filter(Boolean)
        .join(" ") || null,
  );
}

export interface SelectOption {
  value: string;
  label: string;
}

/** A labelled native <select>. */
@Component({
  selector: "wl-select-field",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wl-field">
      <label [for]="id" [class]="labelOnPhone() ? '' : 'max-lg:sr-only'">{{ label() }}</label>
      <select
        [id]="id"
        [class]="labelOnPhone() ? 'wl-input' : 'wl-input max-lg:min-h-9 max-lg:py-1'"
        [value]="value()"
        (change)="value.set($any($event.target).value)"
        [attr.aria-describedby]="hint() ? id + '-hint' : null"
        [attr.data-field]="name()"
      >
        @for (option of options(); track option.value) {
          <option [value]="option.value" [selected]="option.value === value()">
            {{ option.label }}
          </option>
        }
      </select>
      @if (hint()) {
        <p [id]="id + '-hint'" class="wl-hint">{{ hint() }}</p>
      }
    </div>
  `,
})
export class SelectField {
  readonly label = input.required<string>();
  readonly options = input.required<readonly SelectOption[]>();
  readonly value = model<string>("");
  readonly name = input<string>();
  readonly hint = input<string | null>(null);
  /** False: a phone shows only the box (the label stays for screen readers), for a compact picker. */
  readonly labelOnPhone = input(true);
  protected readonly id = `wl-select-${nextId++}`;
}

/**
 * Reads an amount typed by a person: spaces (also non-breaking) are dropped and a decimal comma
 * becomes a dot. Returns a plain decimal string or null when it is not a number.
 */
export function parseAmount(text: string): string | null {
  const cleaned = text
    .trim()
    .replace(/[\s\u00a0\u202f]/g, "")
    .replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  return cleaned.replace(/^(-?)0+(?=\d)/, "$1");
}

/** Shows a stored decimal string the way the current locale writes it in a field (comma in Polish). */
export function amountForInput(value: string | undefined, locale: "pl" | "en"): string {
  if (!value) return "";
  return locale === "pl" ? value.replace(".", ",") : value;
}

/** Moves focus to the first field marked invalid inside `root` (after a failed submit). */
export function focusFirstInvalid(root: HTMLElement | null | undefined): void {
  setTimeout(() => root?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
}
