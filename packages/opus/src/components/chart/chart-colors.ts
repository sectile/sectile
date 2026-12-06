import type { ComputedRef, CSSProperties, InjectionKey } from "vue";
import type { ChartID } from "./chart-data";

/** CSS colors for a chart's data marks and their keys. */
export interface ChartColors {
  /** Applied in series order, or in mark order for pie and hierarchy charts. */
  readonly palette?: readonly string[];
  /** Fills for individually addressable marks, keyed by their data IDs. */
  readonly byId?: ReadonlyMap<ChartID, string>;
  readonly rise?: string;
  readonly fall?: string;
  readonly total?: string;
  readonly scale?: Readonly<{ low?: string; mid?: string; high?: string }>;
}

export const chartSeriesCount = 6;

export function chartSeriesColor(index: number, count = chartSeriesCount) {
  return `--ui-chart-series-${index % count + 1}` as const;
}

export function chartColorPresentation(colors?: ChartColors) {
  const palette = colors?.palette;
  const count = palette?.length || chartSeriesCount;
  const style: CSSProperties = {};
  palette?.forEach((color, index) => { style[chartSeriesColor(index, count)] = color; });
  for (const role of ["rise", "fall", "total"] as const) {
    const color = colors?.[role];
    if (color) style[`--ui-chart-${role}`] = color;
  }
  for (const stop of ["low", "mid", "high"] as const) {
    const color = colors?.scale?.[stop];
    if (color) style[`--ui-chart-heatmap-${stop}`] = color;
  }
  const marks = new Map<ChartID, `--${string}`>();
  for (const [id, color] of colors?.byId ?? []) {
    const variable = `--ui-chart-mark-${marks.size}` as const;
    marks.set(id, variable);
    style[variable] = color;
  }
  return { count, style, marks, customPalette: !!palette?.length };
}

export type ChartColorPresentation = ReturnType<typeof chartColorPresentation>;
export const chartColorsKey: InjectionKey<ComputedRef<ChartColorPresentation>> = Symbol("chartColors");

export function chartSwatch(index: number, presentation?: ChartColorPresentation, id?: ChartID | null) {
  const mark = id == null ? undefined : presentation?.marks.get(id);
  return `var(${mark ?? chartSeriesColor(index, presentation?.count)})`;
}
