import { ChangeDetectionStrategy, Component, input, signal } from "@angular/core";
import type { EChartsCoreOption } from "echarts/core";
import { NgxEchartsDirective } from "ngx-echarts";

/**
 * A chart with a text alternative: `label` is read by screen readers (role="img"), and the page puts
 * the same numbers in a table nearby. Animation is off; the chart only answers to the data.
 */
@Component({
  selector: "wl-chart",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgxEchartsDirective],
  // The chart library loads when the browser is idle, after the page's text has painted; the
  // placeholder keeps the same box and label, so nothing moves and the label is there from the start.
  template: `
    @defer (on idle) {
      <div
        echarts
        role="img"
        [attr.aria-label]="label()"
        [options]="options()"
        [initOpts]="{ renderer: 'svg' }"
        (chartInit)="instance = $event; ready.set(true)"
        [style.height]="height()"
        class="w-full"
      ></div>
    } @placeholder {
      <div role="img" [attr.aria-label]="label()" [style.height]="height()" class="w-full"></div>
    }
  `,
  host: { class: "block" },
})
export class Chart {
  readonly options = input.required<EChartsCoreOption>();
  readonly label = input.required<string>();
  readonly height = input("320px");

  protected instance: { renderToSVGString(): string } | null = null;
  /** True once the library has drawn the chart (it loads when the browser is idle). */
  readonly ready = signal(false);

  /** The chart as drawn, as a standalone SVG document; null before the library has drawn it. */
  toSvg(): string | null {
    return this.instance?.renderToSVGString() ?? null;
  }
}
