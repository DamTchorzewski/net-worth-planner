import { ChangeDetectionStrategy, Component, input } from "@angular/core";

/** The one <h1> of a page and its one-line lead (a phone gets a compact title and subtitle); actions go into the projected slot. */
@Component({
  selector: "wl-page-header",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div [class]="hideOnPhone() ? 'max-w-2xl max-lg:sr-only' : 'max-w-2xl'">
        <h1 class="text-2xl font-semibold tracking-tight lg:text-4xl">{{ title() }}</h1>
        @if (lead()) {
          <p class="mt-1 text-sm text-ink-2 lg:mt-2 lg:text-lg">{{ lead() }}</p>
        }
      </div>
      <div class="flex flex-wrap gap-2"><ng-content /></div>
    </div>
  `,
  host: { class: "block lg:mb-8", "[class.mb-5]": "!hideOnPhone()" },
})
export class PageHeader {
  readonly title = input.required<string>();
  readonly lead = input<string>();
  /** The phone's overview shows the brand instead: the title stays for screen readers only. */
  readonly hideOnPhone = input(false);
}
