import { type ApplicationConfig, mergeApplicationConfig } from "@angular/core";
import { provideServerRendering, RenderMode, type ServerRoute, withRoutes } from "@angular/ssr";
import { appConfig } from "./app.config";

/** Every page in both languages is written to HTML at build time; the plan itself loads in the browser. */
const serverRoutes: ServerRoute[] = [{ path: "**", renderMode: RenderMode.Prerender }];

export const serverConfig: ApplicationConfig = mergeApplicationConfig(appConfig, {
  providers: [provideServerRendering(withRoutes(serverRoutes))],
});
