import { ChangeDetectionStrategy, Component, computed, inject, input } from "@angular/core";
import { I18n } from "../../core/i18n/i18n";
import type { PageKey } from "../../core/i18n/page-title";
import { PageHeader } from "../../shared/ui/page-header";

/** A section that is not built yet: its title, its promise and an honest note. */
@Component({
  selector: "wl-placeholder-page",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHeader],
  template: `
    <wl-page-header [title]="copy().title" [lead]="copy().lead" />
    <p class="wl-panel p-6 text-ink-2">{{ t().common.comingSoon }}</p>
  `,
})
export class PlaceholderPage {
  /** Bound from the route's data by `withComponentInputBinding()`. */
  readonly page = input.required<Exclude<PageKey, "notFound">>();
  protected readonly t = inject(I18n).t;
  protected readonly copy = computed(() => this.t().pages[this.page()]);
}
