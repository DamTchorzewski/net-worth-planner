import { ChangeDetectionStrategy, Component, input } from "@angular/core";

/**
 * The one <h1> of a page and its one-line lead (a phone gets a compact title and subtitle, clear of the
 * menu button in the corner); actions go into the projected slot.
 */
@Component({
  selector: "wl-page-header",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div [class]="srOnly() ? 'sr-only' : 'max-w-2xl max-lg:pr-12'">
        <h1 class="text-[1.375rem] leading-tight font-semibold tracking-tight lg:text-4xl">
          @if (phoneTitle(); as short) {
            <span class="lg:hidden">{{ short }}</span>
            <span class="max-lg:hidden">{{ title() }}</span>
          } @else {
            {{ title() }}
          }
        </h1>
        @if (phoneLead(); as short) {
          <p class="mt-1 text-sm text-ink-2 lg:hidden">{{ short }}</p>
        }
        @if (lead()) {
          <p
            [class]="
              phoneLead()
                ? 'text-ink-2 max-lg:hidden lg:mt-2 lg:text-lg'
                : 'mt-1 text-sm text-ink-2 lg:mt-2 lg:text-lg'
            "
          >
            {{ lead() }}
          </p>
        }
      </div>
      <!-- Phones: the actions in one row that scrolls sideways, so the page's content starts high. -->
      <div
        class="flex gap-2 max-lg:-mx-4 max-lg:w-[calc(100%+2rem)] max-lg:[scrollbar-width:none] max-lg:overflow-x-auto max-lg:px-4 lg:flex-wrap [&:empty]:hidden"
      >
        <ng-content />
      </div>
    </div>
  `,
  host: { "[class]": "srOnly() ? 'block' : 'mb-5 block lg:mb-8'" },
})
export class PageHeader {
  readonly title = input.required<string>();
  readonly lead = input<string>();
  /** A phone's own title and subtitle, as in the phone concept (wide screens keep the others). */
  readonly phoneTitle = input<string>();
  readonly phoneLead = input<string>();
  /** The overview shows the brand and the paths instead: the title stays for screen readers only. */
  readonly srOnly = input(false);
}
