import type { ComputedRef, CSSProperties, InjectionKey } from "vue";
import type { ChartID } from "./chart.data";

interface FillStyle {
  readonly fill?: string;
  readonly opacity?: number;
}

interface OutlineStyle extends FillStyle {
  readonly stroke?: string;
  readonly strokeWidth?: number;
}

export interface ChartRectangleStyle extends OutlineStyle {
  readonly cornerRadius?: number;
}

export interface ChartBarStyle extends ChartRectangleStyle {
  /** Fraction of the available slot, from 0 to 1. Stacked bars use the chart-level width for the whole stack. */
  readonly widthRatio?: number;
  /** Maximum thickness in CSS pixels. */
  readonly maxWidth?: number;
}

export interface ChartLineStyle {
  readonly stroke?: string;
  readonly width?: number;
  readonly dash?: readonly number[];
  readonly cap?: CanvasLineCap;
  readonly join?: CanvasLineJoin;
  readonly opacity?: number;
}

export interface ChartPointStyle extends OutlineStyle {
  readonly visible?: boolean;
  /** Default radius in CSS pixels for points without a data-driven radius. */
  readonly radius?: number;
  /** An SVG path in local coordinates from −1 to 1, scaled by the point radius. */
  readonly shape?: "circle" | "square" | "diamond" | "triangle" | { readonly path: string };
}

export interface ChartMarkStyles {
  readonly bar?: ChartBarStyle;
  readonly line?: ChartLineStyle;
  readonly point?: ChartPointStyle;
  readonly area?: FillStyle;
  readonly cell?: ChartRectangleStyle & { readonly padding?: number };
  readonly slice?: OutlineStyle;
  readonly box?: ChartRectangleStyle;
  readonly interval?: ChartBarStyle;
  readonly tile?: ChartRectangleStyle;
  readonly node?: ChartRectangleStyle;
  readonly link?: FillStyle;
  readonly candle?: ChartBarStyle & { readonly wickStroke?: string; readonly wickWidth?: number };
}

type MarkStyleKind = keyof ChartMarkStyles;
type ChartTextStyle = { readonly color?: string; readonly fontSize?: number };
type ChartDatumStyles<Kind extends MarkStyleKind> = Pick<ChartMarkStyles, Exclude<Kind, "line" | "area">>;

export type ChartStyles<Kind extends MarkStyleKind = MarkStyleKind, SeriesID extends ChartID = ChartID> = Pick<ChartMarkStyles, Kind> & {
  readonly palette?: readonly string[];
  /** Styles for a series field or declared layer ID. */
  readonly bySeries?: ReadonlyMap<SeriesID, Pick<ChartMarkStyles, Kind>>;
  /** Styles for a row ID in a data-first chart or a datum ID in a composed chart. */
  readonly byId?: ReadonlyMap<ChartID, ChartDatumStyles<Kind>>;
  readonly axis?: ChartTextStyle;
  readonly grid?: ChartLineStyle;
  readonly legend?: ChartTextStyle & { readonly swatchRadius?: number };
  readonly tooltip?: ChartTextStyle & { readonly background?: string; readonly borderColor?: string; readonly cornerRadius?: number };
  readonly rise?: string;
  readonly fall?: string;
  readonly total?: string;
  readonly scale?: Readonly<{ low?: string; mid?: string; high?: string }>;
};

const markKinds = ["bar", "line", "point", "area", "cell", "slice", "box", "interval", "tile", "node", "link", "candle"] as const;
export const chartSeriesCount = 6;

export function chartSeriesColor(index: number, count = chartSeriesCount) {
  return `--ui-chart-series-${index % count + 1}` as const;
}

export function chartStylePresentation(options?: ChartStyles) {
  const palette = options?.palette;
  const count = palette?.length || chartSeriesCount;
  const style: CSSProperties = {};
  const colorVariables = new Map<string, `--${string}`>();
  const datumKinds = new Set<MarkStyleKind>();
  palette?.forEach((color, index) => { style[chartSeriesColor(index, count)] = color; });
  for (const role of ["rise", "fall", "total"] as const) {
    const color = options?.[role];
    if (color) style[`--ui-chart-${role}`] = color;
  }
  for (const stop of ["low", "mid", "high"] as const) {
    const color = options?.scale?.[stop];
    if (color) style[`--ui-chart-heatmap-${stop}`] = color;
  }
  function registerColor(color: string | undefined) {
    if (!color || colorVariables.has(color)) return;
    const variable = `--ui-chart-ink-${colorVariables.size}` as const;
    style[variable] = color;
    colorVariables.set(color, variable);
  }
  function registerMarks(marks: ChartMarkStyles, datum = false) {
    for (const kind of markKinds) {
      const mark = marks[kind];
      if (!mark) continue;
      if (datum) datumKinds.add(kind);
      if ("fill" in mark) registerColor(mark.fill);
      if ("stroke" in mark) registerColor(mark.stroke);
    }
    registerColor(marks.candle?.wickStroke);
  }
  if (options) registerMarks(options);
  options?.bySeries?.forEach(marks => registerMarks(marks));
  options?.byId?.forEach(marks => registerMarks(marks, true));
  if (options?.axis?.color) style["--ui-chart-label"] = options.axis.color;
  const axisSize = pixels(options?.axis?.fontSize);
  if (axisSize) style["--ui-chart-tick-size"] = axisSize;
  registerColor(options?.grid?.stroke);
  const legend = options?.legend;
  const tooltip = options?.tooltip;
  return {
    count, style, options, colorVariables, datumKinds, customPalette: !!palette?.length,
    legend: { color: legend?.color, fontSize: pixels(legend?.fontSize) },
    legendSwatch: { borderRadius: pixels(legend?.swatchRadius) },
    tooltip: {
      "--ui-chart-tooltip-color": tooltip?.color,
      "--ui-chart-tooltip-font-size": pixels(tooltip?.fontSize),
      "--ui-chart-tooltip-background": tooltip?.background,
      "--ui-chart-tooltip-border": tooltip?.borderColor,
      "--ui-chart-tooltip-radius": pixels(tooltip?.cornerRadius),
    } satisfies CSSProperties,
  };
}

export type ChartStylePresentation = ReturnType<typeof chartStylePresentation>;
export const chartStylesKey: InjectionKey<ComputedRef<ChartStylePresentation>> = Symbol("chartStyles");
export const chartSeriesIDsKey: InjectionKey<ComputedRef<readonly ChartID[]>> = Symbol("chartSeriesIDs");

export function chartStyleNumber(value: number | undefined, fallback: number, maximum = Infinity) {
  return value !== undefined && Number.isFinite(value) && value >= 0 ? Math.min(value, maximum) : fallback;
}

function pixels(value: number | undefined) {
  return value !== undefined && Number.isFinite(value) && value >= 0 ? `${value}px` : undefined;
}

export function chartDash(dash: readonly number[] | undefined, fallback: number[]) {
  return dash?.every(value => Number.isFinite(value) && value >= 0) ? [...dash] : fallback;
}

export function mergeChartMarkStyle<T>(base: T | undefined, override: T | undefined): T | undefined {
  return base && override ? { ...base, ...override } : override ?? base;
}

export function chartMarkStyle<Kind extends MarkStyleKind>(options: ChartStyles | undefined, kind: Kind, series?: ChartID) {
  return mergeChartMarkStyle(options?.[kind], series === undefined ? undefined : options?.bySeries?.get(series)?.[kind]);
}

export function chartSwatch(index: number, presentation?: ChartStylePresentation, id?: ChartID | null, series?: ChartID, kind?: MarkStyleKind) {
  if (kind) {
    const base = chartMarkStyle(presentation?.options, kind, series);
    const datum: ChartMarkStyles | undefined = id == null ? undefined : presentation?.options?.byId?.get(id);
    const mark = mergeChartMarkStyle(base, datum?.[kind]);
    const color = (kind === "line" ? datum?.point?.fill : undefined)
      ?? (mark && "fill" in mark ? mark.fill : undefined) ?? (mark && "stroke" in mark ? mark.stroke : undefined);
    if (color) return color;
  }
  return `var(${chartSeriesColor(index, presentation?.count)})`;
}
