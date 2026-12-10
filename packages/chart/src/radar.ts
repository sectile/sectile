import { validateStableID, type StableID } from '@sectile/core/identity';
import { unwrap } from '@sectile/core/result';
import type { RevisionSnapshot } from '@sectile/core/revision';
import type { ChartResult } from './result.js';
import { tryCreateLinearScale, type ChartNumericDomain, type ChartTick } from './scale.js';
import { tryCreatePreparedChartController, type ChartController, type PreparedChartLayout } from './internal/interaction/interaction.controller.js';
import type { ChartControlledValues, ChartState } from './internal/interaction/interaction.state.js';
import type { ChartPlotRect } from './internal/layout/layout.contracts.js';
import type { ChartLimits } from './internal/model/model.contracts.js';
import { DEFAULT_CHART_LIMITS, tryNormalizeChartLimits } from './internal/model/model.limits.js';
import { FilledPathWriter, filledVertexLimit } from './internal/projection/filled-path.js';
import type { ChartPolylineBatch, ChartProjection, ChartProjectionBatch, ChartRadialGuideLayout } from './internal/projection/project.js';
import { chartFail, chartOK } from './internal/chart.result.js';

export interface ChartRadarSpoke<ID extends StableID = StableID> {
  readonly id: ID;
  readonly label: string;
}

export interface ChartRadarObservation<ID extends StableID = StableID> {
  readonly id: ID;
  readonly spokeID: ID;
  readonly value: number;
}

export interface ChartRadarSeries<ID extends StableID = StableID> {
  readonly id: ID;
  readonly label?: string;
  readonly fill?: boolean;
  readonly values: readonly ChartRadarObservation<ID>[];
}

export interface ChartRadarDefinition<ID extends StableID = StableID> {
  readonly spokes: readonly ChartRadarSpoke<ID>[];
  readonly domain: ChartNumericDomain;
  readonly series: readonly ChartRadarSeries<ID>[];
}

export interface ChartRadarOptions<ID extends StableID = StableID> extends ChartRadarDefinition<ID> {
  readonly limits?: ChartLimits;
  readonly initialValues?: Omit<ChartControlledValues<ID>, 'view'>;
  readonly controlled?: Omit<ChartControlledValues<ID>, 'view'>;
}

export interface ChartRadarDatum<ID extends StableID = StableID> extends ChartRadarObservation<ID> {
  readonly seriesID: ID;
  readonly seriesLabel: string;
  readonly spokeLabel: string;
  readonly label: string;
}

export interface ChartRadarController<ID extends StableID = StableID> {
  readonly controller: ChartController<ID>;
  getDatum(id: ID): ChartRadarDatum<ID> | null;
  replace(definition: ChartRadarDefinition<ID>, expectedRevision?: number): ChartResult<RevisionSnapshot<ChartState<ID>>>;
}

interface Radar<ID extends StableID> {
  readonly spokes: ChartRadialGuideLayout<ID>['spokes'];
  readonly ticks: readonly ChartTick<number>[];
  readonly series: readonly { readonly ratios: Float64Array; readonly fill: boolean }[];
  readonly filledDatums: number;
  readonly identities: readonly ID[];
  readonly records: ReadonlyMap<ID, ChartRadarDatum<ID>>;
}

const RADAR_PALETTE = [
  [45, 99, 185, 255], [38, 125, 97, 255], [169, 76, 116, 255], [160, 88, 42, 255], [99, 78, 163, 255],
] as const;

export function createChartRadarController<ID extends StableID>(options: ChartRadarOptions<ID>): ChartRadarController<ID> {
  return unwrap(tryCreateChartRadarController(options));
}

export function tryCreateChartRadarController<ID extends StableID>(options: ChartRadarOptions<ID>): ChartResult<ChartRadarController<ID>> {
  if (options === null || typeof options !== 'object') return invalidRadar('Radar needs spokes, a shared domain, and series.');
  const limits = tryNormalizeChartLimits(options.limits ?? {}, DEFAULT_CHART_LIMITS);
  if (!limits.ok) return limits;
  const initial = prepareRadar(options, limits.value);
  if (!initial.ok) return initial;
  let current: Radar<ID> | null = initial.value;
  const layout = (radar: Radar<ID>): PreparedChartLayout<ID> => ({
    identities: radar.identities,
    accept: () => { current = radar; },
    project: (_viewport, plot, maximum) => projectRadar(radar, plot, maximum),
  });
  const owner = tryCreatePreparedChartController(layout(initial.value), limits.value, options.initialValues, options.controlled, () => { current = null; });
  if (!owner.ok) return owner;
  return chartOK(Object.freeze({
    controller: owner.value.controller,
    getDatum: (id: ID) => current?.records.get(id) ?? null,
    replace(definition: ChartRadarDefinition<ID>, expectedRevision?: number) {
      return owner.value.replace(() => {
        const next = prepareRadar(definition, limits.value);
        return next.ok ? chartOK(layout(next.value)) : next;
      }, expectedRevision);
    },
  }));
}

function prepareRadar<ID extends StableID>(definition: ChartRadarDefinition<ID>, limits: Readonly<Required<ChartLimits>>): ChartResult<Radar<ID>> {
  if (definition === null || typeof definition !== 'object') return invalidRadar('Radar needs spokes, a shared domain, and series.');
  try {
    const { spokes, series, domain } = definition;
    if (!Array.isArray(spokes) || spokes.length < 3 || spokes.length > 64 || !Array.isArray(series)) {
      return invalidRadar('Radar requires three through 64 ordered spokes and an array of series.');
    }
    // The shared query index has 16-bit batch indices. A filled series needs two batches.
    const layerCeiling = Math.min(limits.maxLayers, 32_768);
    if (series.length > layerCeiling) return chartFail('resource-rejection', 'chart-layer-ceiling-exceeded', 'Radar series exceed the layer ceiling.');
    if (series.length * spokes.length > limits.maxDatums) return chartFail('resource-rejection', 'chart-datum-ceiling-exceeded', 'Radar observations exceed the datum ceiling.');

    const { minimum, maximum } = domain;
    const scale = tryCreateLinearScale({ minimum, maximum }, { start: 0, end: 1 });
    if (!scale.ok) return scale;
    const bySpoke = new Map<ID, number>();
    const directions: Array<ChartRadialGuideLayout<ID>['spokes'][number]> = [];
    for (const { id, label } of spokes as readonly ChartRadarSpoke<ID>[]) {
      if (validateStableID(id, limits.maxIDCodeUnits) !== null || bySpoke.has(id) || typeof label !== 'string' || label.trim() === '') {
        return invalidRadar('Radar spokes need distinct stable IDs and readable labels.');
      }
      const index = directions.length;
      const angle = index * (Math.PI * 2 / spokes.length);
      bySpoke.set(id, index);
      directions.push(Object.freeze({ id, label, x: Math.sin(angle), y: -Math.cos(angle) }));
    }
    const knownSeries = new Set<ID>();
    const records = new Map<ID, ChartRadarDatum<ID>>();
    const normalized: Array<Radar<ID>['series'][number]> = [];
    const identities: ID[] = [];
    let filledDatums = 0;
    for (const { id: seriesID, label, fill, values } of series as readonly ChartRadarSeries<ID>[]) {
      if (validateStableID(seriesID, limits.maxIDCodeUnits) !== null || knownSeries.has(seriesID)
        || (label !== undefined && typeof label !== 'string') || (fill !== undefined && typeof fill !== 'boolean')) {
        return invalidRadar('Radar series need distinct stable IDs and valid labels and fill settings.');
      }
      if (!Array.isArray(values) || values.length !== directions.length) return invalidRadar('Every radar series needs one observation per spoke.');
      knownSeries.add(seriesID);
      const ordered: ID[] = [];
      const ratios = new Float64Array(directions.length);
      const seriesLabel = label ?? String(seriesID);
      for (const { id, spokeID, value } of values as readonly ChartRadarObservation<ID>[]) {
        const index = bySpoke.get(spokeID);
        if (index === undefined || ordered[index] !== undefined || validateStableID(id, limits.maxIDCodeUnits) !== null || records.has(id)) {
          return invalidRadar('Radar observations need unique IDs and exactly one value for each declared spoke.');
        }
        const ratio = scale.value.normalize(value);
        if (ratio === null || value < minimum || value > maximum) return invalidRadar('Radar values must be finite and within their shared domain.');
        ordered[index] = id;
        ratios[index] = ratio;
        const spokeLabel = directions[index]!.label;
        records.set(id, Object.freeze({ id, seriesID, seriesLabel, spokeID, spokeLabel, value, label: `${seriesLabel}, ${spokeLabel}: ${value}` }));
      }
      for (const id of ordered) identities.push(id);
      normalized.push({ ratios, fill: fill === true });
      if (fill) filledDatums += directions.length;
    }
    return chartOK({ spokes: Object.freeze(directions), ticks: scale.value.ticks(5), series: normalized,
      filledDatums, identities: Object.freeze(identities), records });
  } catch {
    return invalidRadar('Radar fields must be readable.');
  }
}

function projectRadar<ID extends StableID>(radar: Radar<ID>, plot: ChartPlotRect, maximum: number):
  ChartResult<Pick<ChartProjection<ID>, 'profile' | 'coordinate' | 'batches' | 'diagnostics' | 'radialGuides'>> {
  const representedDatums = radar.identities.length;
  const vertices = radar.filledDatums * 3;
  if (representedDatums > maximum || vertices > filledVertexLimit(maximum)) {
    return chartFail('resource-rejection', 'chart-projection-ceiling-exceeded', 'Radar observations or fan vertices exceed the projection ceiling.',
      { representedDatums, maximum, vertices, vertexCeiling: filledVertexLimit(maximum) });
  }
  const shortest = Math.min(plot.width, plot.height);
  const radius = shortest / 2 - Math.min(20, shortest / 8);
  const x = Math.fround(plot.x + plot.width / 2);
  const y = Math.fround(plot.y + plot.height / 2);
  const guides: ChartRadialGuideLayout<ID> = Object.freeze({ center: Object.freeze({ x, y }), radius, spokes: radar.spokes,
    ticks: Object.freeze(radar.ticks.map(({ value, position }) => Object.freeze({ value, position: position * radius }))) });
  const batches: ChartProjectionBatch[] = [];
  const count = radar.spokes.length;
  for (const [layerIndex, series] of radar.series.entries()) {
    const positions = new Float32Array(count * 2);
    const colors = new Uint8Array(count * 4);
    const color = RADAR_PALETTE[layerIndex % RADAR_PALETTE.length]!;
    const segments = new Float32Array(count * 4);
    const endpoints = new Uint32Array(count * 2);
    const identityIndices = Uint32Array.from({ length: count }, (_, index) => layerIndex * count + index);
    for (let index = 0; index < count; index++) {
      const spoke = radar.spokes[index]!;
      const distance = (series.ratios[index] as number) * radius;
      positions[index * 2] = x + distance * spoke.x;
      positions[index * 2 + 1] = y + distance * spoke.y;
      colors.set(color, index * 4);
    }
    const fan = series.fill ? new FilledPathWriter(count * 3, count, 'radial') : undefined;
    const triangle = fan === undefined ? undefined : new Float32Array([x, y, 0, 0, 0, 0]);
    for (let index = 0; index < count; index++) {
      const next = (index + 1) % count;
      const firstX = positions[index * 2]!, firstY = positions[index * 2 + 1]!;
      const secondX = positions[next * 2]!, secondY = positions[next * 2 + 1]!;
      segments[index * 4] = firstX; segments[index * 4 + 1] = firstY;
      segments[index * 4 + 2] = secondX; segments[index * 4 + 3] = secondY;
      endpoints[index * 2] = index; endpoints[index * 2 + 1] = next;
      if (fan !== undefined && triangle !== undefined) {
        triangle[2] = firstX; triangle[3] = firstY; triangle[4] = secondX; triangle[5] = secondY;
        fan.append(triangle, 3, identityIndices[index]!, identityIndices[next]!);
      }
    }
    if (fan !== undefined) batches.push(Object.freeze({ ...fan.finish(layerIndex), opacity: 0.22, colors: Uint8Array.from(color) }));
    const outline: ChartPolylineBatch = Object.freeze({ type: 'polyline', layerIndex, part: 1, hit: 'radial', positions,
      colors, offsets: Uint32Array.of(0, count), identityIndices, draw: Object.freeze({ segments, endpoints, colors }) });
    batches.push(outline);
  }
  const diagnostics = Object.freeze({ sourceDatums: representedDatums, representedDatums, fullSourceScans: 0,
    emittedPrimitives: representedDatums + radar.filledDatums, filledVertices: vertices, filledIndices: vertices });
  return chartOK({ profile: 'layered', coordinate: 'radial', radialGuides: guides, batches: Object.freeze(batches), diagnostics });
}

function invalidRadar<T>(message: string): ChartResult<T> { return chartFail('construction', 'chart-definition-invalid', message); }
