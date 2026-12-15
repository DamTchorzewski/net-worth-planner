import { computed, inject, Injectable } from "@angular/core";
import { Theme } from "../../core/theme/theme";

/**
 * The design tokens as plain hex colours for ECharts (its colour parser does not read OKLCH). The values
 * are the hex sources of the OKLCH tokens in styles.css; DESIGN.md lists both.
 */
export interface ChartPalette {
  dark: boolean;
  ink: string;
  ink2: string;
  line: string;
  surface: string;
  raised: string;
  accent: string;
  positive: string;
  negative: string;
  warning: string;
  /** Baseline, path A, path B, path C: colours with their line styles, in that fixed order. */
  scenarios: [string, string, string, string];
  font: string;
}

/** Solid, dash, dot, dash-dot: scenarios never differ by colour alone. */
export const SCENARIO_DASH: readonly (number[] | "solid")[] = [
  "solid",
  [8, 5],
  [2, 4],
  [9, 4, 2, 4],
];
/** Marker shapes in the same order. */
export const SCENARIO_SYMBOL = ["circle", "diamond", "triangle", "rect"] as const;

const LIGHT: ChartPalette = {
  dark: false,
  ink: "#0E1424",
  ink2: "#4E5A75",
  line: "#D9DEEA",
  surface: "#FFFFFF",
  raised: "#EEF1F8",
  accent: "#5B4BEA",
  positive: "#047857",
  negative: "#B91C1C",
  warning: "#B45309",
  scenarios: ["#1F5FD6", "#9A2FCC", "#4D7A12", "#C2412F"],
  font: '"Inter Variable", ui-sans-serif, system-ui, sans-serif',
};

const DARK: ChartPalette = {
  dark: true,
  ink: "#E7ECF7",
  ink2: "#9AA6C0",
  line: "#24304A",
  surface: "#111829",
  raised: "#172036",
  accent: "#A99FFF",
  positive: "#34D399",
  negative: "#F87171",
  warning: "#FBBF24",
  scenarios: ["#4C8DFF", "#D16BFF", "#A6E35A", "#FF7A6B"],
  font: LIGHT.font,
};

@Injectable({ providedIn: "root" })
export class ChartTheme {
  private readonly theme = inject(Theme);

  readonly palette = computed<ChartPalette>(() => {
    const choice = this.theme.choice();
    const dark = choice === "dark" || (choice === "system" && this.theme.systemDark());
    return dark ? DARK : LIGHT;
  });
}
