import {
  ArrowDownUp,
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
