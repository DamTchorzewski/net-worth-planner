import type { Routes } from "@angular/router";

/**
 * The pages of one locale. Polish is served at `/`, English under `/en/`, with the same paths, so
 * every page has an address per language (standards: accessibility.md, Locale).
 */
const pages: Routes = [
  {
    path: "",
    data: { page: "dashboard" },
    loadComponent: () => import("./features/dashboard/dashboard-page").then((m) => m.DashboardPage),
  },
  {
    path: "net-worth",
    data: { page: "netWorth" },
    loadComponent: () => import("./features/net-worth/net-worth-page").then((m) => m.NetWorthPage),
  },
  {
    path: "cashflow",
    data: { page: "cashflow" },
    loadComponent: () => import("./features/cashflow/cashflow-page").then((m) => m.CashflowPage),
  },
  {
    path: "loans",
    data: { page: "loans" },
    loadComponent: () => import("./features/loans/loans-page").then((m) => m.LoansPage),
  },
  {
    path: "taxes",
    data: { page: "taxes" },
    loadComponent: () => import("./features/taxes/taxes-page").then((m) => m.TaxesPage),
  },
  {
    path: "scenarios",
    data: { page: "scenarios" },
    loadComponent: () => import("./features/scenarios/scenarios-page").then((m) => m.ScenariosPage),
  },
  {
    path: "simulation",
    data: { page: "simulation" },
    loadComponent: () =>
      import("./features/simulation/simulation-page").then((m) => m.SimulationPage),
  },
  { path: "data", data: { page: "data" }, loadComponent: placeholder },
  {
    path: "settings",
    data: { page: "settings" },
    loadComponent: () => import("./features/settings/settings-page").then((m) => m.SettingsPage),
  },
  {
    path: "**",
    data: { page: "notFound" },
    loadComponent: () => import("./features/not-found/not-found-page").then((m) => m.NotFoundPage),
  },
];

function placeholder() {
  return import("./features/placeholder/placeholder-page").then((m) => m.PlaceholderPage);
}

export const routes: Routes = [
  { path: "en", children: pages },
  { path: "", children: pages },
];

/** Every page path without the locale prefix (smoke and a11y tests, sitemap). */
export const PAGE_PATHS = [
  "/",
  "/net-worth",
  "/cashflow",
  "/loans",
  "/taxes",
  "/scenarios",
  "/simulation",
  "/data",
  "/settings",
] as const;
