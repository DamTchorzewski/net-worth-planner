import { ChangeDetectionStrategy, Component, input } from "@angular/core";

/** The one <h1> of a page and its one-line lead; actions go into the projected slot. */
@Component({
  selector: "wl-page-header",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div class="max-w-2xl">
        <h1 class="text-3xl font-semibold tracking-tight md:text-4xl">{{ title() }}</h1>
        @if (lead()) {
          <p class="mt-2 text-lg text-ink-2">{{ lead() }}</p>
        }
      </div>
      <div class="flex flex-wrap gap-2"><ng-content /></div>
    </div>
  `,
  host: { class: "block mb-8" },
})
export class PageHeader {
  readonly title = input.required<string>();
  readonly lead = input<string>();
}
