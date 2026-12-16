import { isPlatformBrowser } from "@angular/common";
import {
  ApplicationRef,
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  inject,
  PLATFORM_ID,
} from "@angular/core";
import { Shell } from "./core/layout/shell";

@Component({
  selector: "wl-root",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Shell],
  template: `<wl-shell />`,
})
export class App {
  constructor() {
    // The page is prerendered and the app starts after the first paint (public/boot.js); once it
    // has hydrated and settled, `data-app="ready"` says so (the end-to-end tests wait for it).
    if (isPlatformBrowser(inject(PLATFORM_ID))) {
      const root = inject(DOCUMENT).documentElement;
      void inject(ApplicationRef)
        .whenStable()
        .then(() => root.setAttribute("data-app", "ready"));
    }
  }
}
