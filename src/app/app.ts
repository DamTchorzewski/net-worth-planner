import { ChangeDetectionStrategy, Component } from "@angular/core";
import { Shell } from "./core/layout/shell";

@Component({
  selector: "wl-root",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Shell],
  template: `<wl-shell />`,
})
export class App {}
