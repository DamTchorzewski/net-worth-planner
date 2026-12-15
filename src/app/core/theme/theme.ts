import { DOCUMENT, isPlatformBrowser } from "@angular/common";
import { effect, inject, Injectable, PLATFORM_ID, signal } from "@angular/core";

export type ThemeChoice = "system" | "light" | "dark";
export const THEME_KEY = "wl-theme";

/**
 * Light, dark or the system setting. The choice is a local preference (localStorage, no cookie);
 * an inline script in `src/index.html` applies it before the first paint so the page never flashes.
 */
@Injectable({ providedIn: "root" })
export class Theme {
  private readonly document = inject(DOCUMENT);
  private readonly media = this.document.defaultView?.matchMedia?.("(prefers-color-scheme: dark)");

  readonly choice = signal<ThemeChoice>(readChoice(this.document.defaultView?.localStorage));
  readonly systemDark = signal(this.media?.matches ?? false);

  constructor() {
    // At build time (prerendering) there is no visitor: the inline script picks the theme on load.
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    this.media?.addEventListener("change", (e) => this.systemDark.set(e.matches));
    effect(() => {
      const choice = this.choice();
      const dark = choice === "dark" || (choice === "system" && this.systemDark());
      this.document.documentElement.dataset["theme"] = dark ? "dark" : "light";
      try {
        if (choice === "system") this.document.defaultView?.localStorage.removeItem(THEME_KEY);
        else this.document.defaultView?.localStorage.setItem(THEME_KEY, choice);
      } catch {
        // Storage can be blocked (private mode); the theme still works for this visit.
      }
    });
  }
}

function readChoice(storage: Storage | undefined): ThemeChoice {
  try {
    const value = storage?.getItem(THEME_KEY);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}
