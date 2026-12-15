import { type BootstrapContext, bootstrapApplication } from "@angular/platform-browser";
import { App } from "./app/app";
import { serverConfig } from "./app/app.config.server";

/** Build-time prerendering of every page (docs/architecture.md, First load); there is no server at run time. */
export default function bootstrap(context: BootstrapContext) {
  return bootstrapApplication(App, serverConfig, context);
}
