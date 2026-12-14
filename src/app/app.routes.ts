import type { Routes } from "@angular/router";

/**
 * The pages of one locale. Polish is served at `/`, English under `/en/`, with the same paths, so
 * every page has an address per language (standards: accessibility.md, Locale).
 */
const pages: Routes = [
  { path: "", data: { page: "dashboard" }, loadComponent: placeholder },
  { path: "net-worth", data: { page: "netWorth" }, loadComponent: placeholder },
  { path: "cashflow", data: { page: "cashflow" }, loadComponent: placeholder },
  { path: "loans", data: { page: "loans" }, loadComponent: placeholder },
  { path: "taxes", data: { page: "taxes" }, loadComponent: placeholder },
  { path: "scenarios", data: { page: "scenarios" }, loadComponent: placeholder },
  { path: "simulation", data: { page: "simulation" }, loadComponent: placeholder },
  { path: "data", data: { page: "data" }, loadComponent: placeholder },
  { path: "settings", data: { page: "settings" }, loadComponent: placeholder },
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
