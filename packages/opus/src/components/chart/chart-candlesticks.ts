import { tryCreateCandlestickSeries, tryProjectCandlesticks, type ChartCandlestick, type ChartCandlestickMark } from "@sectile/chart/candlestick";
import { CHART_POINT_STRIDE, type ChartProjection } from "@sectile/chart/projection";
import { createLinearScale } from "@sectile/chart/scale";

const priceFields = ["open", "high", "low", "close"] as const;
type PriceField = typeof priceFields[number];
type DatumID = ChartProjection["identities"][number];
export type ChartCandlestickLayers = Readonly<Record<PriceField, DatumID>>;

type CandlestickMark = ChartCandlestickMark<number> & { readonly ids: readonly DatumID[] };

const unit = { minimum: 0, maximum: 1 };
const frameX = createLinearScale(unit, { start: 0, end: 1 });
const frameY = createLinearScale(unit, { start: 0, end: -1 });

export function projectCandlestickMarks(projection: ChartProjection, layers: ChartCandlestickLayers): {
  layerIndices: ReadonlyMap<number, PriceField>;
  marks: readonly CandlestickMark[];
} | undefined {
  const layerIndices = new Map<number, PriceField>();
  for (const field of priceFields) {
    const index = projection.layerRevisions?.findIndex(({ layerID }) => layerID === layers[field]) ?? -1;
    if (index >= 0) layerIndices.set(index, field);
  }
  if (layerIndices.size !== priceFields.length) return;

  const slots = new Map<number, Partial<Record<PriceField, number>> & { ids: DatumID[] }>();
  for (const batch of projection.batches) {
    const field = layerIndices.get(batch.layerIndex);
    if (!field || batch.type !== "point") continue;
    for (let index = 0; index < batch.positions.length; index += CHART_POINT_STRIDE) {
      const x = batch.positions[index];
      const y = batch.positions[index + 1];
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      const slot = slots.get(x) ?? { ids: [] };
      slot[field] = y;
      const id = projection.identities[batch.identityIndices[index / CHART_POINT_STRIDE]];
      if (id !== undefined) slot.ids.push(id);
      slots.set(x, slot);
    }
  }

  // The legacy four-layer prop supplies coordinates from the current paint frame.
  // Keeping that frame as the input space preserves scale transforms and in-flight tweens.
  const candles: ChartCandlestick<number>[] = [];
  const sources: { ids: readonly DatumID[]; wick?: { high: number; low: number } }[] = [];
  for (const [x, { open, high, low, close, ids }] of slots) {
    if (open === undefined || high === undefined || low === undefined || close === undefined) continue;
    const top = Math.min(high, low, open, close);
    const bottom = Math.max(high, low, open, close);
    candles.push({ id: sources.length, x, open: -open, close: -close, high: -top, low: -bottom });
    // The four source layers can put a wick endpoint inside the body, including mid-transition.
    sources.push({ ids, wick: high === top && low === bottom ? undefined : { high, low } });
  }
  const series = tryCreateCandlestickSeries(candles);
  if (!series.ok) return;
  const projected = tryProjectCandlesticks(series.value, {
    xDomain: { minimum: -Number.MAX_VALUE, maximum: Number.MAX_VALUE },
    xScale: frameX, yScale: frameY, maximumRepresentatives: candles.length,
  });
  if (!projected.ok) return;
  const marks = projected.value.map(mark => {
    const { ids, wick } = sources[mark.datum.id]!;
    return { ...mark, ...wick, ids };
  });
  return { layerIndices, marks };
}
