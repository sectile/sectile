import { createChartController } from '@sectile/chart/controller';
import { createChartDefinition, type ChartDefinition } from '@sectile/chart/definition';
import { getChartDatumInfo, type ChartDatumInfo } from '@sectile/chart/model';
import { createChartHierarchyController } from '@sectile/chart/hierarchy';
import { createChartFlowController } from '@sectile/chart/flow';
import { createChartRadarController } from '@sectile/chart/radar';
import type { StableID } from '@sectile/core';
import { hitTestChartProjection } from '@sectile/chart/query';
import { createCandlestickSeries, projectCandlesticks, type ChartCandlestickMark } from '@sectile/chart/candlestick';
import { createLinearScale } from '@sectile/chart/scale';

type Datum = { id: number; time: Date; value: number } | { id: string; time: number; value: number };

const definition: ChartDefinition<Datum, StableID> = {
  coordinate: { kind: 'cartesian' as const, axes: [
    { id: 'time', orientation: 'x' as const, scale: 'temporal' as const, field: 'time' },
    { id: 2, orientation: 'y' as const, scale: 'linear' as const, field: 'value' },
  ] },
  layers: [{
    id: 'revenue', kind: 'line' as const, xAxis: 'time', yAxis: 2,
    data: [{ id: 1, time: new Date(0), value: 4 }, { id: '2', time: 1_000, value: 8 }],
  }],
};

const normalized = createChartDefinition<Datum, StableID>(definition);
const controller = createChartController<StableID>({ definition, viewCapabilities: [{ axisID: 'time' }] });
controller.applyPatch({ operations: [] });
controller.dispatch({ type: 'zoom-axis-view', axisID: 'time', factor: 2 });
const projection = controller.project({ viewport: { width: 640, height: 320 } });
if (projection.ok) hitTestChartProjection(projection.value, { x: 10, y: 10 });
normalized.model.size satisfies number;
getChartDatumInfo(controller.getModel(), 1) satisfies ChartDatumInfo<StableID> | null;
controller.dispose();

const series = createCandlestickSeries([{ id: 'day-1' as const, x: 1, open: 8, high: 11, low: 7, close: 10 }]);
const domain = { minimum: 0, maximum: 12 };
const scale = createLinearScale(domain, { start: 0, end: 90 });
const candles = projectCandlesticks(series, { xDomain: domain, xScale: scale, yScale: scale });
candles satisfies readonly ChartCandlestickMark<'day-1'>[];

const hierarchy = createChartHierarchyController({ nodes: [
  { id: 'catalog', parentID: null }, { id: 'published', parentID: 'catalog', weight: 5 },
] as const });
hierarchy.setRoot('published');
hierarchy.getDatum('published')?.weight satisfies number | undefined;
hierarchy.controller.project({ viewport: { width: 640, height: 320 } });
hierarchy.controller.dispose();

const flow = createChartFlowController<StableID>({
  stages: [{ id: 'input', nodes: [{ id: 1 }] }, { id: 'output', nodes: [{ id: 2 }] }],
  links: [{ id: 'throughput', source: 1, target: 2, weight: 8 }],
});
const throughput = flow.getDatum('throughput');
if (throughput?.kind === 'link') throughput.source satisfies StableID;
flow.controller.dispose();

const radar = createChartRadarController<StableID>({
  spokes: [{ id: 'focus', label: 'Focus' }, { id: 'range', label: 'Range' }, { id: 'speed', label: 'Speed' }],
  domain: { minimum: 0, maximum: 100 },
  series: [{ id: 'team', fill: true, values: [{ id: 1, spokeID: 'focus', value: 50 },
    { id: 2, spokeID: 'range', value: 60 }, { id: 3, spokeID: 'speed', value: 70 }] }],
});
radar.getDatum(1)?.spokeID satisfies StableID | undefined;
radar.controller.dispose();
