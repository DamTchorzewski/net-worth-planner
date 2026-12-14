import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from "@angular/core";
import { CURRENCY_CODES, type CurrencyCode } from "@engine/index";
import { I18n } from "../../core/i18n/i18n";
import { PlanStore } from "../../core/state/plan.store";
import { Preferences } from "../../core/state/preferences";
import { APP_VERSION } from "../../core/version";
import { Confirm } from "../../shared/ui/confirm";
import { amountForInput, parseAmount, SelectField, TextField } from "../../shared/ui/fields";
import { PageHeader } from "../../shared/ui/page-header";

/** The plan's assumptions, the NBP opt-in and the data kept in this browser. */
@Component({
  selector: "wl-settings-page",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHeader, TextField, SelectField],
  template: `
    <wl-page-header [title]="t().pages.settings.title" [lead]="t().pages.settings.lead" />

    @if (store.household(); as h) {
      <div class="grid max-w-4xl gap-8">
        <section aria-labelledby="plan-title" class="wl-panel p-6">
          <h2 id="plan-title" class="text-xl font-semibold">{{ t().settings.planTitle }}</h2>
          <form novalidate class="mt-4 grid gap-4 sm:grid-cols-2" (submit)="savePlan($event)">
            <wl-text-field
              name="planName"
              [label]="t().settings.planName"
              [(value)]="name"
              [error]="errors().name"
            />
            <wl-select-field
              name="baseCurrency"
              [label]="t().settings.baseCurrency"
              [hint]="t().settings.baseCurrencyHint"
              [options]="currencyOptions"
              [(value)]="baseCurrency"
            />
            <wl-text-field
              name="inflation"
              inputmode="decimal"
              [label]="t().settings.inflation"
              [(value)]="inflation"
              [error]="errors().inflation"
            />
            <wl-text-field
              name="horizon"
              inputmode="numeric"
              [label]="t().settings.horizon"
              [(value)]="horizon"
              [error]="errors().horizon"
            />
            <wl-text-field
              name="startDate"
              type="date"
              [label]="t().plan.startDate"
              [(value)]="startDate"
              [error]="errors().startDate"
            />
            @if (h.accounts.length > 0) {
              <wl-select-field
                name="mainAccount"
                [label]="t().plan.mainAccount"
                [options]="accountOptions()"
                [(value)]="mainAccount"
              />
            }
            <div class="flex flex-wrap items-center gap-3 sm:col-span-2">
              <button type="submit" class="wl-button">{{ t().common.save }}</button>
              <p role="status" class="wl-hint">{{ planStatus() }}</p>
            </div>
          </form>
        </section>

        <section id="nbp" aria-labelledby="nbp-title" class="wl-panel p-6">
          <h2 id="nbp-title" class="text-xl font-semibold">{{ t().settings.nbpTitle }}</h2>
          <p class="mt-2 max-w-3xl text-ink-2">{{ t().settings.nbpBody }}</p>
          <label class="mt-4 flex min-h-10 items-center gap-3">
            <input
              type="checkbox"
              class="size-5 accent-(--wl-accent)"
              [checked]="prefs.nbp()"
              (change)="prefs.nbp.set($any($event.target).checked)"
            />
            <span class="font-semibold">{{ t().settings.nbpToggle }}</span>
          </label>
        </section>

        <section aria-labelledby="data-title" class="wl-panel p-6">
          <h2 id="data-title" class="text-xl font-semibold">{{ t().settings.dataTitle }}</h2>
          <p class="mt-2 max-w-3xl text-ink-2">{{ t().settings.dataBody }}</p>
          <div class="mt-4 flex flex-wrap gap-2">
            <button type="button" class="wl-button-quiet" (click)="reset('sample')">
              {{ t().settings.resetSample }}
            </button>
            <button type="button" class="wl-button-quiet" (click)="reset('empty')">
              {{ t().settings.resetEmpty }}
            </button>
            <button type="button" class="wl-button wl-button-danger" (click)="deleteAll()">
              {{ t().settings.deleteAll }}
            </button>
          </div>
          <p role="status" class="wl-hint mt-3">{{ dataStatus() }}</p>
        </section>

        <section aria-labelledby="about-title" class="wl-panel p-6">
          <h2 id="about-title" class="text-xl font-semibold">{{ t().settings.about }}</h2>
          <p class="mt-2 text-ink-2">{{ t().settings.version(version) }}</p>
          <p class="mt-2 max-w-3xl text-ink-2">{{ t().shell.disclaimer }}</p>
          <p class="mt-2">
            <a
              class="underline underline-offset-4"
              href="https://github.com/DamTchorzewski/net-worth-planner"
              rel="noopener"
              target="_blank"
              >{{ t().shell.source }} {{ t().common.newTab }}</a
            >
          </p>
        </section>
      </div>
    } @else {
      <p role="status" class="text-ink-2">{{ t().plan.loading }}</p>
    }
  `,
})
export class SettingsPage {
  protected readonly store = inject(PlanStore);
  protected readonly prefs = inject(Preferences);
  private readonly i18n = inject(I18n);
  private readonly confirm = inject(Confirm);
  protected readonly t = this.i18n.t;
  protected readonly version = APP_VERSION;

  protected readonly name = signal("");
  protected readonly baseCurrency = signal("PLN");
  protected readonly inflation = signal("");
  protected readonly horizon = signal("");
  protected readonly startDate = signal("");
  protected readonly mainAccount = signal("");
  protected readonly submitted = signal(false);
  protected readonly planStatus = signal("");
  protected readonly dataStatus = signal("");

  protected readonly currencyOptions = CURRENCY_CODES.filter((c) => c !== "BTC").map((c) => ({
    value: c,
    label: c,
  }));
  protected readonly accountOptions = computed(() =>
    (this.store.household()?.accounts ?? []).map((a) => ({ value: a.id, label: a.name })),
  );

  protected readonly errors = computed(() => {
    const e = this.t().common.errors;
    if (!this.submitted()) return { name: null, inflation: null, horizon: null, startDate: null };
    const inflation = parseAmount(this.inflation());
    const horizon = Number(this.horizon());
    return {
      name: this.name().trim() ? null : e.required,
      inflation:
        inflation === null ? e.number : Math.abs(Number(inflation)) > 50 ? e.range(-50, 50) : null,
      horizon: !Number.isInteger(horizon) || horizon < 1 || horizon > 80 ? e.range(1, 80) : null,
      startDate: /^\d{4}-\d{2}-\d{2}$/.test(this.startDate()) ? null : e.date,
    };
  });

  constructor() {
    // Refill the form when the plan is loaded or replaced (a reset, an import).
    let lastId: unknown = null;
    effect(() => {
      const h = this.store.household();
      if (!h || h === lastId) return;
      lastId = h;
      if (this.submitted()) return;
      const locale = this.i18n.locale();
      this.name.set(h.name);
      this.baseCurrency.set(h.baseCurrency);
      this.inflation.set(amountForInput(h.assumptions.inflation, locale));
      this.horizon.set(String(h.horizonYears));
      this.startDate.set(h.startDate);
      this.mainAccount.set(h.assumptions.mainAccountId ?? h.accounts[0]?.id ?? "");
    });
  }

  protected savePlan(event: Event): void {
    event.preventDefault();
    this.submitted.set(true);
    if (Object.values(this.errors()).some(Boolean)) {
      this.planStatus.set(
        this.t().common.errors.fixErrors(Object.values(this.errors()).filter(Boolean).length),
      );
      return;
    }
    this.store.update((h) => ({
      ...h,
      name: this.name().trim(),
      baseCurrency: this.baseCurrency() as CurrencyCode,
      horizonYears: Number(this.horizon()),
      startDate: this.startDate(),
      assumptions: {
        ...h.assumptions,
        inflation: parseAmount(this.inflation())!,
        mainAccountId: this.mainAccount() || undefined,
      },
    }));
    this.submitted.set(false);
    this.planStatus.set(this.t().settings.saved);
  }

  protected async reset(kind: "sample" | "empty"): Promise<void> {
    const s = this.t().settings;
    const label = kind === "sample" ? s.resetSample : s.resetEmpty;
    if (await this.confirm.ask(label, s.resetConfirm, label)) {
      this.store.reset(kind);
      this.dataStatus.set(s.resetDone);
    }
  }

  protected async deleteAll(): Promise<void> {
    const s = this.t().settings;
    if (await this.confirm.ask(s.deleteAll, s.deleteAllConfirm, s.deleteAll)) {
      await this.store.deleteAll();
      this.prefs.clear();
      this.dataStatus.set(s.deleted);
    }
  }
}
