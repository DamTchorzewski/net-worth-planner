import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from "@angular/core";
import { RouterLink } from "@angular/router";
import { type Decimal, plRulesFor, plTaxYear, TAX_PROFILES } from "@engine/index";
import { Format } from "../../core/format/format";
import { I18n } from "../../core/i18n/i18n";
import { PlanStore } from "../../core/state/plan.store";
import { amountForInput, parseAmount, SelectField, TextField } from "../../shared/ui/fields";
import { PageHeader } from "../../shared/ui/page-header";

type Profile = (typeof TAX_PROFILES)[number];

/** The plan's tax profile, each person's tax year and the rules with their legal sources. */
@Component({
  selector: "wl-taxes-page",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHeader, SelectField, TextField, RouterLink],
  template: `
    <wl-page-header [title]="t().pages.taxes.title" [lead]="t().pages.taxes.lead" />

    @if (store.household(); as h) {
      <section aria-labelledby="profile-title" class="wl-panel p-6">
        <h2 id="profile-title" class="text-xl font-semibold">{{ t().taxes.profileTitle }}</h2>
        <fieldset class="mt-4">
          <legend class="sr-only">{{ t().taxes.profileTitle }}</legend>
          <div class="grid gap-3 md:grid-cols-3">
            @for (p of profiles; track p) {
              <label
                class="flex cursor-pointer gap-3 rounded-control border border-line-strong p-4 has-checked:border-2 has-checked:border-accent has-checked:bg-accent-soft"
              >
                <input
                  type="radio"
                  name="profile"
                  class="mt-1 size-4 accent-(--wl-accent)"
                  [value]="p"
                  [checked]="profile() === p"
                  (change)="setProfile(p)"
                />
                <span>
                  <span class="block font-semibold">{{ t().taxes.profiles[p].title }}</span>
                  <span class="block text-sm text-ink-2">{{ t().taxes.profiles[p].body }}</span>
                </span>
              </label>
            }
          </div>
        </fieldset>
        @if (profile() === "generic") {
          <form class="mt-4 flex flex-wrap items-end gap-3" novalidate (submit)="saveRate($event)">
            <wl-text-field
              name="taxRate"
              inputmode="decimal"
              [label]="t().taxes.genericRate"
              [(value)]="rate"
              [error]="rateError()"
            />
            <button type="submit" class="wl-button mb-0.5">{{ t().common.save }}</button>
          </form>
        }
        <p role="status" class="wl-hint mt-3">{{ status() }}</p>
        @if (profile() !== "none" && grossCount() === 0) {
          <p class="mt-3 rounded-control border border-warning px-4 py-3 text-warning">
            {{ t().taxes.noGross }}
            <a class="underline underline-offset-4" [routerLink]="i18n.link('/cashflow')">{{
              t().nav.cashflow
            }}</a>
          </p>
        }
      </section>

      @if (profile() === "pl") {
        <section aria-labelledby="year-title" class="mt-10">
          <div class="mb-4 flex flex-wrap items-end justify-between gap-4">
            <h2 id="year-title" class="text-xl font-semibold">
              {{ t().taxes.yearTitle(selectedYear()) }}
            </h2>
            <div class="w-40">
              <wl-select-field
                name="year"
                [label]="t().common.year"
                [options]="yearOptions()"
                [value]="String(selectedYear())"
                (valueChange)="chosenYear.set(+$event)"
              />
            </div>
          </div>
          @if (!rulesExact()) {
            <p
              role="note"
              class="mb-4 rounded-control border border-warning px-4 py-3 text-warning"
            >
              {{ t().taxes.borrowed(selectedYear(), rulesYear()) }}
            </p>
          }
          @if (people().length === 0) {
            <p class="wl-panel p-5 text-ink-2">{{ t().taxes.nothingThisYear }}</p>
          }
          <div class="grid gap-4 lg:grid-cols-2">
            @for (p of people(); track p.personId) {
              <article class="wl-panel p-5" [attr.aria-labelledby]="'person-' + p.personId">
                <div class="flex items-baseline justify-between gap-2">
                  <h3 [id]="'person-' + p.personId" class="text-lg font-semibold">
                    {{ personName(p.personId) }}
                  </h3>
                  <span class="text-sm text-ink-2">{{
                    t().taxes.effective(fmt.percent(p.effective))
                  }}</span>
                </div>
                <dl class="mt-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-sm">
                  @for (line of p.lines; track line.label) {
                    <dt [class.font-semibold]="line.strong" [class.text-ink-2]="!line.strong">
                      {{ line.label }}
                    </dt>
                    <dd class="num text-right" [class.font-semibold]="line.strong">
                      {{ fmt.money(line.value, "PLN") }}
                    </dd>
                  }
                </dl>
              </article>
            }
          </div>
          <p class="wl-hint mt-4 max-w-3xl">{{ t().taxes.annualNote }}</p>
        </section>

        <section aria-labelledby="rules-title" class="mt-10">
          <h2 id="rules-title" class="mb-3 text-xl font-semibold">
            {{ t().taxes.rulesTitle(rulesYear()) }}
          </h2>
          <div
            class="wl-panel overflow-x-auto"
            tabindex="0"
            role="region"
            [attr.aria-label]="t().taxes.rulesTitle(rulesYear())"
          >
            <table class="wl-table" aria-labelledby="rules-title">
              <tbody>
                @for (r of ruleRows(); track r.label) {
                  <tr>
                    <th scope="row" class="font-normal text-ink">{{ r.label }}</th>
                    <td class="num">{{ r.value }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <h3 class="mt-6 mb-2 font-semibold">{{ t().taxes.sources }}</h3>
          <ul class="list-disc space-y-1 pl-5 text-sm">
            @for (s of sources(); track s.url) {
              <li>
                <a
                  class="underline underline-offset-4"
                  [href]="s.url"
                  rel="noopener"
                  target="_blank"
                  >{{ s.title }} {{ t().common.newTab }}</a
                >
              </li>
            }
          </ul>
        </section>
      }
      <p class="wl-hint mt-8 max-w-3xl">{{ t().taxes.disclaimer }}</p>
    } @else {
      <p role="status" class="text-ink-2">{{ t().plan.loading }}</p>
    }
  `,
})
export class TaxesPage {
  protected readonly store = inject(PlanStore);
  protected readonly i18n = inject(I18n);
  protected readonly fmt = inject(Format);
  protected readonly t = this.i18n.t;
  protected readonly String = String;
  protected readonly profiles = TAX_PROFILES;

  protected readonly chosenYear = signal<number | null>(null);
  protected readonly rate = signal("");
  protected readonly rateSubmitted = signal(false);
  protected readonly status = signal("");

  protected readonly profile = computed<Profile>(
    () => this.store.household()?.taxProfile ?? "none",
  );
  protected readonly grossCount = computed(
    () => this.store.household()?.flows.filter((f) => f.kind === "income" && f.gross).length ?? 0,
  );

  protected readonly yearOptions = computed(() =>
    (this.store.projection()?.years ?? []).map((y) => ({
      value: String(y.year),
      label: String(y.year),
    })),
  );
  protected readonly selectedYear = computed(() => {
    const years = this.store.projection()?.years ?? [];
    const chosen = this.chosenYear();
    if (chosen && years.some((y) => y.year === chosen)) return chosen;
    const startsInJanuary = this.store.household()?.startDate.slice(5, 7) === "01";
    return (years[startsInJanuary ? 0 : 1] ?? years[0])?.year ?? new Date().getFullYear();
  });
  protected readonly rulesYear = computed(() => plRulesFor(this.selectedYear()).rules.year);
  protected readonly rulesExact = computed(() => plRulesFor(this.selectedYear()).exact);
  protected readonly sources = computed(() => plRulesFor(this.selectedYear()).rules.sources);

  protected readonly people = computed(() => {
    const h = this.store.household();
    const y = this.store.projection()?.years.find((x) => x.year === this.selectedYear());
    if (!h || !y) return [];
    const c = this.t().taxes;
    return plTaxYear(y.taxInput, h).map(({ personId, result: r }) => {
      const lines: { label: string; value: Decimal; strong?: boolean }[] = [
        { label: c.lines.gross, value: r.gross, strong: true },
        { label: c.lines.social, value: r.social },
        { label: c.lines.health, value: r.health },
      ];
      const optional: [string, Decimal][] = [
        [c.lines.scale, r.scaleTax],
        [c.lines.linear, r.linearTax],
        [c.lines.lump, r.lumpTax],
        [c.lines.rental, r.rentalTax],
        [c.lines.solidarity, r.solidarity],
        [c.lines.ppkEmployee, r.ppkEmployee],
        [c.lines.ppkEmployer, r.ppkEmployer],
        [c.lines.ikze, r.ikzeDeducted],
      ];
      for (const [label, value] of optional) if (value.gt(0)) lines.push({ label, value });
      lines.push({ label: c.lines.net, value: r.net, strong: true });
      const effective = r.gross.gt(0) ? r.total.div(r.gross).mul(100).toNumber() : 0;
      return { personId, lines, effective };
    });
  });

  protected readonly ruleRows = computed(() => {
    const r = plRulesFor(this.selectedYear()).rules;
    const c = this.t().taxes.rules;
    const pct = (v: string) => this.fmt.percent(v, 2);
    const zl = (v: string) => this.fmt.money(v, "PLN");
    return [
      { label: c.scale, value: `${pct(r.scale.lowRate)} / ${pct(r.scale.highRate)}` },
      { label: c.threshold, value: zl(r.scale.threshold) },
      { label: c.reducing, value: zl(r.scale.reducingAmount) },
      { label: c.employeeCosts, value: zl(r.employeeCosts) },
      { label: c.linear, value: pct(r.linearRate) },
      { label: c.capital, value: pct(r.capitalGainsRate) },
      {
        label: c.rental,
        value: `${pct(r.rental.lowRate)} / ${pct(r.rental.highRate)} (${zl(r.rental.threshold)})`,
      },
      {
        label: c.employeeSocial,
        value: pct(
          String(
            Number(r.social.employeePension) +
              Number(r.social.employeeDisability) +
              Number(r.social.employeeSickness),
          ),
        ),
      },
      { label: c.cap, value: zl(r.social.annualCap) },
      {
        label: c.selfEmployedBase,
        value: `${zl(r.social.selfEmployedBase)} / ${zl(r.social.preferentialBase)}`,
      },
      { label: c.health, value: `${pct(r.health.rate)} / ${pct(r.health.linearRate)}` },
      { label: c.healthMin, value: zl(r.health.minimumMonthly) },
      { label: c.healthCap, value: zl(r.health.linearDeductionCap) },
      {
        label: c.healthLump,
        value: `${zl(r.health.lump.upTo60k)} / ${zl(r.health.lump.upTo300k)} / ${zl(r.health.lump.above)}`,
      },
      { label: c.ppk, value: `${pct(r.ppk.employee)} / ${pct(r.ppk.employer)}` },
      {
        label: c.limits,
        value: `${zl(r.limits.ike)} / ${zl(r.limits.ikze)} / ${zl(r.limits.ikzeSelfEmployed)}`,
      },
    ];
  });

  protected readonly rateError = computed(() => {
    if (!this.rateSubmitted()) return null;
    const v = parseAmount(this.rate());
    const e = this.t().common.errors;
    if (v === null) return e.number;
    if (Number(v) < 0 || Number(v) > 90) return e.range(0, 90);
    return null;
  });

  constructor() {
    effect(() => {
      const h = this.store.household();
      if (h) this.rate.set(amountForInput(h.assumptions.taxRate, this.i18n.locale()));
    });
  }

  protected personName(id: string): string {
    return (
      this.store.household()?.people.find((p) => p.id === id)?.name ?? this.t().netWorth.ownerShared
    );
  }

  protected setProfile(profile: Profile): void {
    this.store.update((h) => ({ ...h, taxProfile: profile }));
    this.status.set(this.t().taxes.profileSaved(this.t().taxes.profiles[profile].title));
  }

  protected saveRate(event: Event): void {
    event.preventDefault();
    this.rateSubmitted.set(true);
    if (this.rateError()) return;
    const rate = parseAmount(this.rate())!;
    this.store.update((h) => ({ ...h, assumptions: { ...h.assumptions, taxRate: rate } }));
    this.rateSubmitted.set(false);
    this.status.set(this.t().settings.saved);
  }
}
