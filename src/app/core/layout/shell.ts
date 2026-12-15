import {
  ChangeDetectionStrategy,
  Component,
  computed,
  type ElementRef,
  inject,
  viewChild,
} from "@angular/core";
import { NgTemplateOutlet } from "@angular/common";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from "@angular/router";
import { filter } from "rxjs";
import {
  LucideDynamicIcon,
  LucideMenu,
  LucideMonitor,
  LucideMoon,
  LucideShieldCheck,
  LucideSun,
  LucideX,
  type LucideIcon,
} from "@lucide/angular";
import { ConfirmHost } from "../../shared/ui/confirm";
import { PlanSummary } from "./plan-summary";
import { Logo } from "../../shared/ui/logo";
import { I18n, urlInLocale } from "../i18n/i18n";
import { Theme, type ThemeChoice } from "../theme/theme";
import { NAV_ITEMS } from "./nav-items";

/** The frame of every page: skip link, sidebar (a dialog on small screens), main, footer. */
@Component({
  selector: "wl-shell",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterOutlet,
    NgTemplateOutlet,
    RouterLink,
    RouterLinkActive,
    Logo,
    ConfirmHost,
    PlanSummary,
    LucideDynamicIcon,
    LucideMenu,
    LucideX,
    LucideShieldCheck,
  ],
  templateUrl: "./shell.html",
})
export class Shell {
  protected readonly i18n = inject(I18n);
  protected readonly theme = inject(Theme);
  protected readonly t = this.i18n.t;
  protected readonly nav = NAV_ITEMS;
  protected readonly themes: { value: ThemeChoice; icon: LucideIcon }[] = [
    { value: "system", icon: LucideMonitor },
    { value: "light", icon: LucideSun },
    { value: "dark", icon: LucideMoon },
  ];
  protected readonly otherLocaleUrl = computed(() =>
    urlInLocale(this.i18n.url(), this.i18n.otherLocale()),
  );
  constructor() {
    inject(Router)
      .events.pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((e) => this.i18n.navigated(e.urlAfterRedirects));
  }

  private readonly menu = viewChild.required<ElementRef<HTMLDialogElement>>("menu");

  protected themeLabel(value: ThemeChoice): string {
    const s = this.t().shell;
    return value === "system" ? s.themeSystem : value === "light" ? s.themeLight : s.themeDark;
  }

  protected openMenu(): void {
    this.menu().nativeElement.showModal();
  }

  protected closeMenu(): void {
    this.menu().nativeElement.close();
  }
}
