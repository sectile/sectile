import type { ChartAxisInputValue, ChartBoxSummary, ChartTemporalValue, ChartWaterfallRole } from "@sectile/chart/contract";
import type { ChartFlowDefinition, ChartFlowLink, ChartFlowStage } from "@sectile/chart/flow";
import type { ChartHierarchyDefinition, ChartHierarchyNode } from "@sectile/chart/hierarchy";
import type { ChartRadarDefinition, ChartRadarSeries, ChartRadarSpoke } from "@sectile/chart/radar";
import type { ChartID, ChartFieldAxis, ChartRowsProps, DataChartProps } from "./chart-data";
import type { ChartFieldSeries, ChartCategoryField, ChartValueField, FieldOf } from "./cartesian-series";

type Fields<Row, Default extends string, Value, Prop extends string = Default> =
  Default extends FieldOf<Row, Value>
    ? { readonly [Key in Prop]?: FieldOf<Row, Value> }
    : { readonly [Key in Prop]: FieldOf<Row, Value> };
type Axis<Row, Name extends "x" | "y", Value> = Name extends FieldOf<Row, Value>
  ? { readonly [Key in Name]?: ChartFieldAxis<Row, Value> }
  : { readonly [Key in Name]: ChartFieldAxis<Row, Value> & { readonly field: FieldOf<Row, Value> } };
type Numeric = number | null | undefined;
type AxisValue = ChartAxisInputValue | null | undefined;
type Rows<Row extends object> = Pick<ChartRowsProps<Row>, "data" | "getId">;
type Series<Row> = { readonly series: readonly ChartFieldSeries<Row>[] };
type Candle = Readonly<{ date: ChartTemporalValue; open: number; high: number; low: number; close: number }>;
type Changes<Row> = Exclude<Row, { role: "subtotal" | "total" }>;
type WaterfallDelta<Row> = [Changes<Row>] extends [never]
  ? { readonly delta?: ChartValueField<Row> }
  : Fields<Changes<Row>, "delta", Numeric>;

interface ChartDataKinds<Row extends object> {
  line: Rows<Row> & Series<NoInfer<Row>> & { readonly x: ChartFieldAxis<NoInfer<Row>, ChartAxisInputValue> & { readonly field: FieldOf<NoInfer<Row>, ChartAxisInputValue> } };
  bar: Rows<Row> & Series<NoInfer<Row>> & { readonly category: ChartCategoryField<NoInfer<Row>> };
  combo: Rows<Row> & Axis<NoInfer<Row>, "x", ChartAxisInputValue> & {
    readonly series: readonly (ChartFieldSeries<NoInfer<Row>> & { readonly kind: "bar" | "line" | "scatter"; readonly axis?: "primary" | "secondary" })[];
  };
  heatmap: Rows<Row> & Axis<NoInfer<Row>, "x", ChartID> & Axis<NoInfer<Row>, "y", ChartID> & Fields<NoInfer<Row>, "value", Numeric>;
  "calendar-heatmap": Pick<Rows<Row>, "data"> & Fields<NoInfer<Row>, "date", ChartTemporalValue | string> & Fields<NoInfer<Row>, "value", Numeric>;
  pie: Rows<Row> & Fields<NoInfer<Row>, "label", ChartID, "category"> & Fields<NoInfer<Row>, "value", Numeric>;
  scatter: Rows<Row> & Axis<NoInfer<Row>, "x", AxisValue> & Axis<NoInfer<Row>, "y", AxisValue> & {
    readonly size?: { readonly field: ChartValueField<NoInfer<Row>>; readonly maximumRadius: number; readonly domainMaximum?: number };
  };
  candlestick: { readonly data: readonly Candle[] };
  histogram: { readonly data: readonly number[] };
  "box-plot": Rows<Row> & Fields<NoInfer<Row>, "category", ChartID> & Fields<NoInfer<Row>, "summary", ChartBoxSummary>;
  band: Rows<Row> & Axis<NoInfer<Row>, "x", ChartAxisInputValue> & Fields<NoInfer<Row>, "lower", Numeric> & Fields<NoInfer<Row>, "upper", Numeric>;
  interval: Rows<Row> & Fields<NoInfer<Row>, "lane", ChartID> & Fields<NoInfer<Row>, "start", ChartTemporalValue> & Fields<NoInfer<Row>, "end", ChartTemporalValue>;
  waterfall: Rows<Row> & Fields<NoInfer<Row>, "category", ChartID> & NoInfer<WaterfallDelta<Row>> & {
    readonly role?: FieldOf<NoInfer<Row>, ChartWaterfallRole | undefined>;
  };
  hierarchy: { readonly data: ChartHierarchyDefinition["nodes"] };
  sankey: { readonly data: ChartFlowDefinition };
  radar: { readonly data: ChartRadarDefinition };
}

export type ChartDataKind = keyof ChartDataKinds<object>;
type ColorOptions = Pick<DataChartProps, "colors">;
export type ChartData<Kind extends ChartDataKind, Row extends object = object> = ChartDataKinds<Row>[Kind] & ColorOptions;
type ScalarDataKind = "candlestick" | "histogram";
type StructuredKind = ScalarDataKind | "hierarchy" | "sankey" | "radar";
type NodeID<Stages extends readonly ChartFlowStage[]> = Stages[number]["nodes"][number]["id"];
type FlowLinkTo<ID> = ChartFlowLink & { readonly source: ID; readonly target: ID };
type ScoresFor<ID extends ChartID> = ChartRadarSeries & {
  readonly values: readonly (ChartRadarSeries["values"][number] & { readonly spokeID: ID })[];
};

/** Connects the inferred data row to the fields used by the chosen chart. */
export function createChartData<const Kind extends Exclude<ChartDataKind, StructuredKind>, const Row extends object>(
  _kind: Kind,
  data: { readonly data: readonly Row[] } & ChartData<NoInfer<Kind>, Row>,
): ChartData<Kind, Row>;
export function createChartData<const Kind extends ScalarDataKind>(
  _kind: Kind,
  data: ChartData<NoInfer<Kind>>,
): ChartData<Kind>;
export function createChartData<const Nodes extends readonly ChartHierarchyNode[]>(
  _kind: "hierarchy",
  data: { readonly data: Nodes & readonly ChartHierarchyNode<NoInfer<Nodes[number]["id"]>>[] } & ColorOptions,
): { readonly data: Nodes } & ColorOptions;
export function createChartData<const Stages extends readonly ChartFlowStage[], const Links extends readonly ChartFlowLink[]>(
  _kind: "sankey",
  data: { readonly data: { readonly stages: Stages; readonly links: Links & readonly FlowLinkTo<NoInfer<NodeID<Stages>>>[] } } & ColorOptions,
): { readonly data: { readonly stages: Stages; readonly links: Links } } & ColorOptions;
export function createChartData<const Spokes extends readonly ChartRadarSpoke[], const Series extends readonly ChartRadarSeries[]>(
  _kind: "radar",
  data: { readonly data: {
    readonly spokes: Spokes;
    readonly domain: ChartRadarDefinition["domain"];
    readonly series: Series & readonly ScoresFor<NoInfer<Spokes[number]["id"]>>[];
  } } & ColorOptions,
): { readonly data: { readonly spokes: Spokes; readonly domain: ChartRadarDefinition["domain"]; readonly series: Series } } & ColorOptions;
export function createChartData(_kind: ChartDataKind, data: object) {
  return data;
}
