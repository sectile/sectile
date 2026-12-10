import type { ResolvedChartLayer } from '../definition/definition.contracts.js';
import type { ChartAxisLayout, ChartPlotRect } from '../layout/layout.contracts.js';
import { readPackedLayerValue, selectPackedVisibleIndices } from '../model/layer-owner.js';
import type { PackedChartLayer } from '../model/model.store.js';
import type { ChartPointBatch } from './project.js';

type Sizing = NonNullable<ResolvedChartLayer['sizing']>;

function radius(value: number, sizing: Sizing): number {
  return sizing.domainMaximum === 0 ? 0 : Math.fround(sizing.maximumRadius * Math.sqrt(Math.min(1, value / sizing.domainMaximum)));
}

function plotFor(x: ChartAxisLayout, y: ChartAxisLayout): ChartPlotRect {
  return Object.freeze({ x: x.descriptor.range.start, y: y.descriptor.range.end,
    width: x.descriptor.range.end - x.descriptor.range.start, height: y.descriptor.range.start - y.descriptor.range.end });
}

export function selectSizedPoints(layer: PackedChartLayer, values: Float64Array, sizing: Sizing, x: ChartAxisLayout, y: ChartAxisLayout,
  maximum: number): ReturnType<typeof selectPackedVisibleIndices> {
  if (sizing.largestRadius === 0) return { indices: new Uint32Array(0), visitedNodes: 0, visibleDatums: 0, overflow: false };
  const plot = plotFor(x, y);
  const right = plot.x + plot.width;
  const bottom = plot.y + plot.height;
  const extent = sizing.largestRadius;
  return selectPackedVisibleIndices(layer.owner, {
    minimumX: x.geometryScale.invert(plot.x - extent) ?? Number.NEGATIVE_INFINITY,
    maximumX: x.geometryScale.invert(right + extent) ?? Number.POSITIVE_INFINITY,
    minimumY: y.geometryScale.invert(bottom + extent) ?? Number.NEGATIVE_INFINITY,
    maximumY: y.geometryScale.invert(plot.y - extent) ?? Number.POSITIVE_INFINITY,
  }, maximum, (index) => {
    const r = radius(values[index] as number, sizing);
    if (r === 0) return false;
    const cx = x.geometryScale.normalize(readPackedLayerValue(layer.owner, index, 0));
    const cy = y.geometryScale.normalize(readPackedLayerValue(layer.owner, index, 1));
    if (cx === null || cy === null) return false;
    const px = Math.fround(cx);
    const py = Math.fround(cy);
    const dx = Math.max(plot.x - px, px - right, 0);
    const dy = Math.max(plot.y - py, py - bottom, 0);
    return dx * dx + dy * dy <= r * r;
  });
}

export function projectSizedPoints(layer: PackedChartLayer, values: Float64Array, sizing: Sizing, layerIndex: number,
  indices: Uint32Array, x: ChartAxisLayout, y: ChartAxisLayout): ChartPointBatch {
  const positions = new Float32Array(indices.length * 2);
  const radii = new Float32Array(indices.length);
  const identityIndices = new Uint32Array(indices.length);
  for (let index = 0; index < indices.length; index++) {
    const source = indices[index] as number;
    positions[index * 2] = x.geometryScale.normalize(readPackedLayerValue(layer.owner, source, 0)) as number;
    positions[index * 2 + 1] = y.geometryScale.normalize(readPackedLayerValue(layer.owner, source, 1)) as number;
    radii[index] = radius(values[source] as number, sizing);
    identityIndices[index] = layer.identityOffset + source;
  }
  return { type: 'point', layerIndex, positions, radii, identityIndices, clip: plotFor(x, y) };
}
