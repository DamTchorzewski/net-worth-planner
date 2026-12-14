import { DOCUMENT } from "@angular/common";
import { computed, inject, Injectable } from "@angular/core";
import { Theme } from "../../core/theme/theme";

/** The design tokens as plain colours for ECharts, re-read when the theme changes. */
export interface ChartPalette {
  ink: string;
  ink2: string;
  line: string;
  surface: string;
  accent: string;
  negative: string;
  warning: string;
  scenarios: [string, string, string, string];
  font: string;
}

@Injectable({ providedIn: "root" })
export class ChartTheme {
  private readonly document = inject(DOCUMENT);
  private readonly theme = inject(Theme);

  readonly palette = computed<ChartPalette>(() => {
    // Read after the theme effect has set data-theme: depend on the same signals.
    const choice = this.theme.choice();
    const dark = choice === "dark" || (choice === "system" && this.theme.systemDark());
    const style = this.document.defaultView?.getComputedStyle(this.document.documentElement);
    const v = (name: string, fallback: string) => style?.getPropertyValue(name).trim() || fallback;
    const pick = (light: string, darkValue: string) => (dark ? darkValue : light);
    return {
      ink: v("--wl-ink", pick("#15212b", "#e6eeea")),
      ink2: v("--wl-ink-2", pick("#4a5862", "#a5b5b2")),
      line: v("--wl-line", pick("#d2dad3", "#2a3d47")),
      surface: v("--wl-surface", pick("#ffffff", "#15232b")),
      accent: v("--wl-accent", pick("#17695e", "#5fc9b4")),
      negative: v("--wl-negative", pick("#b3261e", "#ff8f85")),
      warning: v("--wl-warning", pick("#7f5400", "#e9b44c")),
      scenarios: [
        v("--wl-s1", pick("#17695e", "#5fc9b4")),
        v("--wl-s2", pick("#4b53c9", "#a3a9ff")),
        v("--wl-s3", pick("#a35f00", "#e9b44c")),
        v("--wl-s4", pick("#b23a6f", "#f392bd")),
      ],
      font: '"Public Sans Variable", ui-sans-serif, system-ui, sans-serif',
    };
  });
}
