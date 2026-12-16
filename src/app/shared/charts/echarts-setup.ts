/**
 * The parts of ECharts WealthLab uses, registered once and loaded lazily (a dynamic import from
 * app.config), so the charts never weigh on the first paint. SVG renderer: crisp at any zoom and
 * readable by assistive technology through the aria component.
 */
import { BarChart, LineChart, SankeyChart } from "echarts/charts";
import {
  AriaComponent,
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  MarkPointComponent,
  TooltipComponent,
} from "echarts/components";
import * as echarts from "echarts/core";
import { SVGRenderer } from "echarts/renderers";

echarts.use([
  LineChart,
  BarChart,
  SankeyChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  MarkLineComponent,
  MarkPointComponent,
  AriaComponent,
  SVGRenderer,
]);

export default echarts;
