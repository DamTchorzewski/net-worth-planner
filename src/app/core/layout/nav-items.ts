import {
  LucideArrowDownUp,
  LucideArrowLeftRight,
  LucideDices,
  LucideGitFork,
  LucideHandCoins,
  LucideLandmark,
  LucideLayoutDashboard,
  LucideReceipt,
  LucideSettings,
  type LucideIcon,
} from "@lucide/angular";
import type { Messages } from "../i18n/messages.en";

export interface NavItem {
  /** Path without the locale prefix. */
  path: string;
  label: keyof Messages["nav"];
  icon: LucideIcon;
}

/** The order of the sidebar: today, the model, the futures, then the tools. */
export const NAV_ITEMS: readonly NavItem[] = [
  { path: "/", label: "dashboard", icon: LucideLayoutDashboard },
  { path: "/net-worth", label: "netWorth", icon: LucideLandmark },
  { path: "/cashflow", label: "cashflow", icon: LucideArrowLeftRight },
  { path: "/loans", label: "loans", icon: LucideHandCoins },
  { path: "/taxes", label: "taxes", icon: LucideReceipt },
  { path: "/scenarios", label: "scenarios", icon: LucideGitFork },
  { path: "/simulation", label: "simulation", icon: LucideDices },
  { path: "/data", label: "data", icon: LucideArrowDownUp },
  { path: "/settings", label: "settings", icon: LucideSettings },
];
