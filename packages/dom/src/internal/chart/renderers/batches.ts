import { getChartDataBatch, type ChartDataBatch, type ChartPolygonBatch, type ChartProjection, type ChartProjectionBatch } from '@sectile/chart/projection';
import type { ChartRGBA } from '../chart.contracts.js';

type ChartPaintBatch = { readonly kind: 'screen'; readonly batch: ChartProjectionBatch }
  | { readonly kind: 'data'; readonly batch: ChartDataBatch; readonly part: number };

export function chartPaintBatches(projection: ChartProjection, subset?: readonly ChartProjectionBatch[]): readonly ChartPaintBatch[] {
  if (subset === undefined && projection.batches.length === 0 && projection.dataBatches !== undefined
    && projection.dataBatches.every((batch) => batch.screenBatchIndex === undefined)) {
    return projection.dataBatches.map((batch) => ({ kind: 'data', batch, part: batch.part ?? 0 }));
  }
  return (subset ?? projection.batches).map((screen) => {
    const data = getChartDataBatch(projection, screen);
    if (data === undefined) return { kind: 'screen', batch: screen };
    const colors = screen.colors;
    return { kind: 'data', batch: colors === undefined || colors === data.colors ? data : { ...data, colors }, part: screen.part ?? 0 };
  });
}

export function polygonPaint(batch: ChartPolygonBatch, fallback: readonly number[]): ChartRGBA {
  const color = batch.colors;
  const opacity = batch.opacity ?? 1;
  return color !== undefined && color.length >= 4
    ? [(color[0] as number) / 255, (color[1] as number) / 255, (color[2] as number) / 255, ((color[3] as number) / 255) * opacity]
    : [fallback[0] as number, fallback[1] as number, fallback[2] as number, (fallback[3] as number) * opacity];
}
