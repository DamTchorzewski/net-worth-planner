import {
  type ApplicationConfig,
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
import { provideEchartsCore } from "ngx-echarts";
import { routes } from "./app.routes";
import { PageTitleStrategy } from "./core/i18n/page-title";

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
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
  ],
};
