import { ChangeDetectionStrategy, Component, input } from "@angular/core";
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
  template: `
    <div
      echarts
      role="img"
      [attr.aria-label]="label()"
      [options]="options()"
      [initOpts]="{ renderer: 'svg' }"
      [style.height]="height()"
      class="w-full"
    ></div>
  `,
  host: { class: "block" },
})
export class Chart {
  readonly options = input.required<EChartsCoreOption>();
  readonly label = input.required<string>();
  readonly height = input("320px");
}
