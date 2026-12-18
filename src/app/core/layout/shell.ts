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
import { Menu, Monitor, Moon, ShieldCheck, Sun, X } from "lucide";
import { Icon, type IconNode } from "../../shared/ui/icon";
import { ConfirmHost } from "../../shared/ui/confirm";
import { PlanSummary } from "./plan-summary";
import { Logo } from "../../shared/ui/logo";
import { I18n, urlInLocale } from "../i18n/i18n";
import { Theme, type ThemeChoice } from "../theme/theme";
import { NAV_ITEMS, TAB_ITEMS } from "./nav-items";

/**
 * The frame of every page: skip link; on wide screens one top bar (brand, the plan's figures, the menu
 * with every page and the preferences); on phones and tablets the brand on the overview, the menu
 * button, and a bottom tab bar with the four sections; main, footer.
 */
@Component({
  selector: "wl-shell",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    Icon,
    RouterOutlet,
    NgTemplateOutlet,
    RouterLink,
    RouterLinkActive,
    Logo,
    ConfirmHost,
    PlanSummary,
  ],
  templateUrl: "./shell.html",
})
export class Shell {
  protected readonly icons = { Menu, ShieldCheck, X };
  protected readonly i18n = inject(I18n);
  protected readonly theme = inject(Theme);
  protected readonly t = this.i18n.t;
  protected readonly nav = NAV_ITEMS;
  protected readonly tabs = TAB_ITEMS;
  protected readonly themes: { value: ThemeChoice; icon: IconNode }[] = [
    { value: "system", icon: Monitor },
    { value: "light", icon: Sun },
    { value: "dark", icon: Moon },
  ];
  /** The route without the locale prefix. */
  private readonly bare = computed(
    () =>
      urlInLocale(this.i18n.url(), "pl")
        .replace(/[?#].*$/, "")
        .replace(/(.)\/$/, "$1") || "/",
  );
  protected readonly home = computed(() => this.bare() === "/");
  /** The page the person is on, named on the menu button of wide screens. */
  protected readonly current = computed(() => {
    const item = NAV_ITEMS.find((n) => n.path === this.bare());
    return item ? this.t().nav[item.label] : this.t().shell.menu;
  });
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
