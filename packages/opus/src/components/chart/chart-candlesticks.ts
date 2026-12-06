import { tryCreateCandlestickSeries, tryProjectCandlesticks, type ChartCandlestick, type ChartCandlestickMark } from "@sectile/chart/candlestick";
import { CHART_POINT_STRIDE, type ChartProjection } from "@sectile/chart/projection";
import { createLinearScale } from "@sectile/chart/scale";
import { paintDatumID, type ChartPaintFrame } from "./chart-motion";

const priceFields = ["open", "high", "low", "close"] as const;
type PriceField = typeof priceFields[number];
type DatumID = ChartProjection["identities"][number];
export type ChartCandlestickLayers = Readonly<Record<PriceField, DatumID>>;

type CandlestickMark = ChartCandlestickMark<number> & { readonly ids: readonly DatumID[]; readonly opacity: number };

const unit = { minimum: 0, maximum: 1 };
const frameX = createLinearScale(unit, { start: 0, end: 1 });
const frameY = createLinearScale(unit, { start: 0, end: -1 });

export function projectCandlestickMarks(projection: ChartPaintFrame, layers: ChartCandlestickLayers): {
  layerIndices: ReadonlyMap<number, PriceField>;
  marks: readonly CandlestickMark[];
  departingMarks: readonly CandlestickMark[];
} | undefined {
  const layerIndices = new Map<number, PriceField>();
  for (const field of priceFields) {
    const index = projection.layerRevisions?.findIndex(({ layerID }) => layerID === layers[field]) ?? -1;
    if (index >= 0) layerIndices.set(index, field);
  }
  if (layerIndices.size !== priceFields.length) return;

  type Slot = Partial<Record<PriceField, number>> & { ids: DatumID[]; opacity: number };
  const slots = new Map<number, Slot>();
  const fadingSlots = new Map<number, Slot>();
  for (const batch of projection.batches) {
    const field = layerIndices.get(batch.layerIndex);
    if (!field || batch.type !== "point") continue;
    const batchSlots = batch.departing ? fadingSlots : slots;
    for (let index = 0; index < batch.positions.length; index += CHART_POINT_STRIDE) {
      const x = batch.positions[index];
      const y = batch.positions[index + 1];
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      const mark = index / CHART_POINT_STRIDE;
      const slot = batchSlots.get(x) ?? { ids: [], opacity: 1 };
      slot[field] = y;
      slot.opacity = Math.min(slot.opacity, (batch.transitionOpacity ?? 1) * (batch.markOpacity?.[mark] ?? 1));
      const id = paintDatumID(projection, batch, mark);
      if (id !== undefined) slot.ids.push(id);
      batchSlots.set(x, slot);
    }
  }

  function project(sourceSlots: Map<number, Slot>) {
    // Use current paint coordinates to preserve scale transforms and in-flight tweens.
    const candles: ChartCandlestick<number>[] = [];
    const sources: { ids: readonly DatumID[]; opacity: number; wick?: { high: number; low: number } }[] = [];
    for (const [x, { open, high, low, close, ids, opacity }] of sourceSlots) {
      if (open === undefined || high === undefined || low === undefined || close === undefined) continue;
      const top = Math.min(high, low, open, close);
      const bottom = Math.max(high, low, open, close);
      candles.push({ id: sources.length, x, open: -open, close: -close, high: -top, low: -bottom });
      // The four source layers can put a wick endpoint inside the body, including mid-transition.
      sources.push({ ids, opacity, wick: high === top && low === bottom ? undefined : { high, low } });
    }
    if (!candles.length) return [];
    const series = tryCreateCandlestickSeries(candles);
    if (!series.ok) return [];
    const projected = tryProjectCandlesticks(series.value, {
      xDomain: { minimum: -Number.MAX_VALUE, maximum: Number.MAX_VALUE },
      xScale: frameX, yScale: frameY, maximumRepresentatives: candles.length,
    });
    return projected.ok ? projected.value.map(mark => {
      const { ids, opacity, wick } = sources[mark.datum.id]!;
      return { ...mark, ...wick, ids, opacity };
    }) : [];
  }
  return { layerIndices, marks: project(slots), departingMarks: project(fadingSlots) };
}
