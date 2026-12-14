import { ChangeDetectionStrategy, Component, inject } from "@angular/core";
import { RouterLink } from "@angular/router";
import { I18n } from "../../core/i18n/i18n";
import { PageHeader } from "../../shared/ui/page-header";

@Component({
  selector: "wl-not-found-page",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHeader, RouterLink],
  template: `
    <wl-page-header [title]="t().pages.notFound.title" [lead]="t().pages.notFound.lead" />
    <a class="wl-button" [routerLink]="i18n.link('/')">{{ t().pages.notFound.back }}</a>
  `,
})
export class NotFoundPage {
  protected readonly i18n = inject(I18n);
  protected readonly t = this.i18n.t;
}
