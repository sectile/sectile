import { getChartDataBatch, type ChartDataBatch, type ChartProjection, type ChartProjectionBatch } from '@sectile/chart/projection';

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
