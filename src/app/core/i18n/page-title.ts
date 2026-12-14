import { effect, inject, Injectable, signal } from "@angular/core";
import { Title } from "@angular/platform-browser";
import { type RouterStateSnapshot, TitleStrategy } from "@angular/router";
import type { Messages } from "./messages.en";
import { I18n } from "./i18n";

export type PageKey = keyof Messages["pages"];

/** Sets `<title>` from the route's `data.page` in the current language, and again on a language switch. */
@Injectable({ providedIn: "root" })
export class PageTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly i18n = inject(I18n);
  private readonly page = signal<PageKey | null>(null);

  constructor() {
    super();
    effect(() => {
      const t = this.i18n.t();
      const page = this.page();
      this.title.setTitle(page ? `${t.pages[page].title} | ${t.meta.appName}` : t.meta.appName);
    });
  }

  override updateTitle(snapshot: RouterStateSnapshot): void {
    let route = snapshot.root;
    while (route.firstChild) route = route.firstChild;
    this.page.set((route.data["page"] as PageKey | undefined) ?? null);
  }
}
