import {
  type ApplicationConfig,
  isDevMode,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from "@angular/core";
import {
  provideRouter,
  TitleStrategy,
  withComponentInputBinding,
  withInMemoryScrolling,
  withViewTransitions,
} from "@angular/router";
import { provideClientHydration, withNoIncrementalHydration } from "@angular/platform-browser";
import { provideServiceWorker } from "@angular/service-worker";
import { provideEchartsCore } from "ngx-echarts";
import { routes } from "./app.routes";
import { provideI18n } from "./core/i18n/i18n";
import { PageTitleStrategy } from "./core/i18n/page-title";

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideI18n(),
    // The prerendered HTML is reused, not drawn again (no incremental hydration: its event replay needs inline scripts).
    provideClientHydration(withNoIncrementalHydration()),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: "enabled", anchorScrolling: "enabled" }),
      withViewTransitions({ skipInitialTransition: true }),
    ),
    { provide: TitleStrategy, useClass: PageTitleStrategy },
    // ECharts loads on the first chart, not with the app (docs/frontend.md, Charts).
    provideEchartsCore({
      echarts: () => import("./shared/charts/echarts-setup").then((m) => m.default),
    }),
    // Offline after the first visit (docs/architecture.md, PWA); off in `ng serve`.
    provideServiceWorker("ngsw-worker.js", {
      enabled: !isDevMode(),
      registrationStrategy: "registerWhenStable:30000",
    }),
  ],
};
