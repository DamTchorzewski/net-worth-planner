import {
  ArrowDownUp,
  Banknote,
  ChartSpline,
  Globe,
  Split,
  ArrowLeftRight,
  Dices,
  GitFork,
  HandCoins,
  Landmark,
  LayoutDashboard,
  Receipt,
  Settings,
} from "lucide";
import type { IconNode } from "../../shared/ui/icon";
import type { Messages } from "../i18n/messages.en";

export interface NavItem {
  /** Path without the locale prefix. */
  path: string;
  label: keyof Messages["nav"];
  icon: IconNode;
}

/** The order of the sidebar: today, the model, the futures, then the tools. */
export const NAV_ITEMS: readonly NavItem[] = [
  { path: "/", label: "dashboard", icon: LayoutDashboard },
  { path: "/net-worth", label: "netWorth", icon: Landmark },
  { path: "/cashflow", label: "cashflow", icon: ArrowLeftRight },
  { path: "/loans", label: "loans", icon: HandCoins },
  { path: "/taxes", label: "taxes", icon: Receipt },
  { path: "/scenarios", label: "scenarios", icon: GitFork },
  { path: "/simulation", label: "simulation", icon: Dices },
  { path: "/data", label: "data", icon: ArrowDownUp },
  { path: "/settings", label: "settings", icon: Settings },
];

export interface TabItem {
  path: string;
  label: "tabMultiverse" | "tabMonteCarlo" | "tabCashflow" | "tabPaths";
  icon: IconNode;
  /** The section's colour: the scenario colours in their fixed order. */
  color: string;
}

/** The phone's bottom tab bar: the four sections of the concept; the other pages stay in the menu. */
export const TAB_ITEMS: readonly TabItem[] = [
  { path: "/", label: "tabMultiverse", icon: Globe, color: "var(--wl-s1)" },
  { path: "/simulation", label: "tabMonteCarlo", icon: ChartSpline, color: "var(--wl-s2)" },
  { path: "/cashflow", label: "tabCashflow", icon: Banknote, color: "var(--wl-s3)" },
  { path: "/scenarios", label: "tabPaths", icon: Split, color: "var(--wl-s4)" },
];
