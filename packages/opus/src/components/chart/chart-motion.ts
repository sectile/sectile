import type { ChartAxisLayout, ChartPlotLayout, ChartPlotRect } from "@sectile/chart/layout";
import {
  CHART_ARC_STRIDE,
  CHART_CELL_STRIDE,
  CHART_POINT_STRIDE,
  CHART_RECTANGLE_STRIDE,
  getChartDataBatch,
  type ChartPolylineBatch,
  type ChartProjection,
  type ChartProjectionBatch,
} from "@sectile/chart/projection";
import type { ChartTick } from "@sectile/chart/scale";

export interface ChartPaintTick extends ChartTick {
  readonly opacity?: number;
}

type ChartPaintAxis = Omit<ChartAxisLayout, "ticks"> & { readonly ticks: readonly ChartPaintTick[] };
export type ChartPaintLayout = Omit<ChartPlotLayout, "axes"> & { readonly axes: readonly ChartPaintAxis[] };
type DatumID = ChartProjection["identities"][number];
type ChartPaintBatch = ChartProjectionBatch & {
  readonly retainedIDs?: ReadonlyMap<number, DatumID>;
  readonly lineData?: Float64Array;
};
export type ChartPaintFrame = Omit<ChartProjection, "layout" | "batches"> & {
  readonly layout?: ChartPaintLayout;
  readonly batches: readonly ChartPaintBatch[];
};
const paintOnlyIndex = 0xffffffff;
const second = 1_000;
const minute = 60 * second;
const hour = 60 * minute;
const day = 24 * hour;
const timeTickIntervals = [
  1, 2, 5, 10, 20, 50, 100, 200, 500,
  second, 2 * second, 5 * second, 10 * second, 15 * second, 30 * second,
  minute, 2 * minute, 5 * minute, 10 * minute, 15 * minute, 30 * minute,
  hour, 2 * hour, 3 * hour, 6 * hour, 12 * hour,
  day, 2 * day, 7 * day, 14 * day, 30 * day, 90 * day,
];

export function easeChartProgress(progress: number) {
  return progress * (2 - progress);
}

export function easeInOutChartProgress(progress: number) {
  return progress * progress * (3 - 2 * progress);
}

function mix(from: number, to: number, progress: number) {
  return from + (to - from) * progress;
}

export function paintDatumID(frame: ChartPaintFrame, batch: ChartPaintBatch, index: number) {
  return frame.identities[batch.identityIndices[index]] ?? batch.retainedIDs?.get(index);
}

export function barBaseline(start: number, size: number, zero: number | null | undefined, horizontal: boolean) {
  return Math.min(start + size, Math.max(start, zero ?? (horizontal ? start : start + size)));
}

export function intersectsChartPlot(plot: ChartPlotRect | undefined, x: number, y: number, width: number, height: number) {
  return !plot || (x + width > plot.x && x < plot.x + plot.width && y + height > plot.y && y < plot.y + plot.height);
}

export function alignChartTimeTicks(projection: ChartProjection): ChartProjection {
  const { layout } = projection;
  if (!layout?.axes.some(({ axis }) => axis.orientation === "x" && axis.scale === "temporal")) return projection;

  const axes = layout.axes.map(entry => {
    const { axis, descriptor, scale } = entry;
    if (axis.orientation !== "x" || axis.scale !== "temporal" || axis.ticks < 2) return entry;
    const { minimum, maximum } = descriptor.geometryDomain;
    // Keep the clock marks on the same instants as the visible domain moves.
    const span = maximum - minimum;
    const step = timeTickIntervals.find(value => value >= span / (axis.ticks - 1));
    if (!step || step > span) return entry;
    const ticks: ChartTick[] = [];
    for (let value = Math.ceil(minimum / step) * step; value <= maximum; value += step) {
      const position = scale.normalize(value);
      if (position !== null) ticks.push({ value, position });
    }
    return ticks.length ? { ...entry, ticks } : entry;
  });
  return { ...projection, layout: { ...layout, axes } };
}

function timeWindowShift(previous: ChartPaintAxis, next: ChartAxisLayout) {
  if (previous.axis.scale !== "temporal" || next.axis.scale !== "temporal") return;
  const from = previous.descriptor.geometryDomain;
  const to = next.descriptor.geometryDomain;
  const shift = to.minimum - from.minimum;
  if (shift === to.maximum - from.maximum && Math.abs(shift) < from.maximum - from.minimum) return shift;
}

function tickTransition(previous: ChartPaintAxis, next: ChartPaintAxis, plot: ChartPlotRect, carryScroll: boolean) {
  const scroll = categoryTravel(previous, next, carryScroll);
  const timeAnchor = timeWindowShift(previous, next) && previous.ticks.find(tick => (tick.opacity ?? 1) === 1);
  const timeOffset = timeAnchor ? timeAnchor.position - (previous.scale.normalize(timeAnchor.value) ?? timeAnchor.position) : 0;
  const previousByValue = new Map(previous.ticks.map(tick => [tick.value, tick]));
  const nextValues = new Set(next.ticks.map(tick => tick.value));
  const entering = next.ticks.map(tick => {
    const before = previousByValue.get(tick.value);
    return {
      value: tick.value,
      from: before?.position ?? (scroll
        ? tick.position + scroll
        : (previous.scale.normalize(tick.value) ?? tick.position) + timeOffset),
      to: tick.position,
      opacityFrom: before ? (before.opacity ?? 1) : 0,
      opacityTo: 1,
    };
  });
  const start = next.axis.orientation === "x" ? plot.x : plot.y;
  const end = start + (next.axis.orientation === "x" ? plot.width : plot.height);
  const exiting = previous.ticks.filter(tick => !nextValues.has(tick.value) && tick.opacity !== 0
    && tick.position >= start - 0.5 && tick.position <= end + 0.5)
    .map(tick => ({
      value: tick.value,
      from: tick.position,
      to: scroll ? tick.position - scroll : next.scale.normalize(tick.value) ?? tick.position,
      opacityFrom: tick.opacity ?? 1,
      opacityTo: 0,
    }));
  const transitions = [...entering, ...exiting];

  return (progress: number): ChartPaintAxis => ({
    ...next,
    ticks: transitions.map(tick => ({
      value: tick.value,
      position: mix(tick.from, tick.to, progress),
      opacity: mix(tick.opacityFrom, tick.opacityTo, progress),
    })).sort((first, second) => first.position - second.position),
  });
}

export function sameChartViewport(first: ChartPaintFrame, second: ChartProjection) {
  return first.viewport.width === second.viewport.width
    && first.viewport.height === second.viewport.height
    && first.viewport.devicePixelRatio === second.viewport.devicePixelRatio;
}

export function sameChartAxes(previous: ChartProjection, next: ChartProjection) {
  if (previous.layout === next.layout) return true;
  const old = previous.layout?.axes ?? [];
  const current = next.layout?.axes ?? [];
  if (old.length !== current.length) return false;
  return current.every(({ axis }, index) => sameChartAxis(old[index]!.axis, axis));
}

export function sameChartAxis(before: ChartAxisLayout["axis"], axis: ChartAxisLayout["axis"]) {
  if (before.id !== axis.id || before.orientation !== axis.orientation
    || before.side !== axis.side || before.scale !== axis.scale || before.ticks !== axis.ticks) return false;
  const oldDomain = before.domain;
  const domain = axis.domain;
  if (oldDomain === domain) return true;
  if (oldDomain.kind === "categorical" && domain.kind === "categorical") {
    return oldDomain.values.length === domain.values.length
      && domain.values.every((value, index) => value === oldDomain.values[index]);
  }
  return oldDomain.kind !== "categorical" && domain.kind !== "categorical" && oldDomain.kind === domain.kind
    && oldDomain.minimum === domain.minimum && oldDomain.maximum === domain.maximum;
}

export function chartTransitionDurationToken(previous: ChartProjection | undefined, next: ChartProjection) {
  const oldAxes = previous?.layout?.axes;
  const axes = next.layout?.axes;
  if (axes?.some(({ axis }) => {
    const old = oldAxes?.find(item => item.axis.id === axis.id)?.axis.domain;
    const domain = axis.domain;
    return old?.kind === "categorical" && domain.kind === "categorical"
      && (old.values.length !== domain.values.length || domain.values.some((value, index) => value !== old.values[index]));
  })) return "--ui-chart-category-duration";

  return "--ui-motion-standard";
}

function batchGeometry(batch: ChartProjectionBatch) {
  switch (batch.type) {
    case "point":
    case "polyline": return { key: "positions", values: batch.positions, stride: CHART_POINT_STRIDE } as const;
    case "rectangle": return { key: "rectangles", values: batch.rectangles, stride: CHART_RECTANGLE_STRIDE } as const;
    case "cell": return { key: "cells", values: batch.cells, stride: CHART_CELL_STRIDE } as const;
    case "arc": return { key: "arcs", values: batch.arcs, stride: CHART_ARC_STRIDE } as const;
  }
}

function blendGeometry(from: Float32Array, to: Float32Array) {
  const output = new Float32Array(to.length);
  return (progress: number) => {
    for (let index = 0; index < to.length; index++) output[index] = mix(from[index], to[index], progress);
    return output;
  };
}

function sameIndices(before: Uint32Array, after: Uint32Array) {
  return before.length === after.length && after.every((value, index) => value === before[index]);
}

function compoundMarkTween(previous: ChartPaintFrame, before: ChartPaintBatch | undefined, next: ChartProjection, after: ChartProjectionBatch) {
  if (!before || before.identityIndices.length !== after.identityIndices.length
    || !after.identityIndices.every((id, index) => next.identities[id] === paintDatumID(previous, before, index))) return;
  if (after.type === "polygon" && before.type === "polygon" && before.positions.length === after.positions.length
    && sameIndices(before.triangles, after.triangles)) {
    const positions = blendGeometry(before.positions, after.positions);
    return (progress: number) => ({ ...after, positions: positions(progress) });
  }
  if (after.type === "polyline" && after.hit === "radial" && after.draw && before.type === "polyline" && before.hit === "radial" && before.draw
    && before.positions.length === after.positions.length && before.draw.segments.length === after.draw.segments.length
    && sameIndices(before.draw.endpoints, after.draw.endpoints) && sameIndices(before.offsets, after.offsets)) {
    const positions = blendGeometry(before.positions, after.positions);
    const segments = blendGeometry(before.draw.segments, after.draw.segments);
    const draw = after.draw;
    return (progress: number) => ({ ...after, positions: positions(progress), draw: { ...draw, segments: segments(progress) } });
  }
}

function categoryTravel(previous?: ChartPaintAxis, next?: ChartAxisLayout, carryScroll = false) {
  if (!previous || !next) return 0;
  const from = previous.axis.domain;
  const to = next.axis.domain;
  if (from.kind !== "categorical" || to.kind !== "categorical" || from.values.length !== to.values.length) return 0;

  const first = to.values[0];
  if (first === undefined) return 0;
  const offset = from.values.indexOf(first);
  if (offset < (carryScroll ? 0 : 1) || !from.values.slice(offset).every((value, index) => value === to.values[index])) return 0;

  const anchor = carryScroll ? previous.ticks.find(tick => (tick.opacity ?? 1) === 1 && to.values.includes(tick.value)) : undefined;
  const remaining = anchor ? anchor.position - (previous.scale.normalize(anchor.value) ?? anchor.position) : 0;
  return (previous.scale.normalize(first) ?? 0) - (next.scale.normalize(first) ?? 0) + remaining;
}

export function chartScrollingAxis(previous: ChartProjection | undefined, next: ChartProjection) {
  return next.layout?.axes.find(after => {
    const before = previous?.layout?.axes.find(({ axis }) => axis.id === after.axis.id);
    return before && (categoryTravel(before, after) || (after.axis.orientation === "x" && timeWindowShift(before, after)));
  })?.axis;
}

function retainLineEdges(
  previous: ChartPaintFrame,
  before: ChartPaintBatch | undefined,
  batch: ChartPolylineBatch,
  data: Float64Array,
  from: Float32Array,
  x: ChartAxisLayout,
  y: ChartAxisLayout,
) {
  if (before?.type !== "polyline" || before.offsets.length !== 2) return;
  const geometry = getChartDataBatch(previous, before)?.geometry;
  const beforeData = before?.lineData ?? (geometry?.type === "polyline" ? geometry.positions : undefined);
  const plot = previous.layout?.plot;
  if (!plot || !beforeData?.length) return;

  const stride = CHART_POINT_STRIDE;
  let first = 0;
  let last = beforeData.length;
  // Repeated navigation can interrupt a tween. Keep at most one point past each visible edge.
  while (first + stride < last && before.positions[first + stride] < plot.x) first += stride;
  while (last - stride > first && before.positions[last - 2 * stride] > plot.x + plot.width) last -= stride;
  const minimum = data[0];
  const maximum = data[data.length - stride];
  if (beforeData[first] > maximum || beforeData[last - stride] < minimum) return;

  let left = first;
  let right = last;
  while (beforeData[left] < minimum) left += stride;
  while (beforeData[right - stride] > maximum) right -= stride;
  if (first === left && right === last) return;

  const lead = left - first;
  const end = lead + data.length;
  const positions = new Float32Array(end + last - right);
  const lineData = new Float64Array(positions.length);
  lineData.set(beforeData.subarray(first, left));
  lineData.set(data, lead);
  lineData.set(beforeData.subarray(right, last), end);
  const identityIndices = new Uint32Array(positions.length / stride).fill(paintOnlyIndex);
  identityIndices.set(batch.identityIndices, lead / stride);
  const retainedIDs = new Map<number, DatumID>();
  const starts = new Float32Array(positions.length);
  const ends = new Float32Array(positions.length);
  starts.set(from, lead);
  ends.set(batch.positions, lead);

  // The old edges move with the axis until the plot clip hides them.
  for (let index = 0; index < positions.length; index += stride) {
    if (index >= lead && index < end) continue;
    const origin = index < lead ? first + index : right + index - end;
    const id = paintDatumID(previous, before, origin / stride);
    if (id !== undefined) retainedIDs.set(index / stride, id);
    starts[index] = before.positions[origin];
    starts[index + 1] = before.positions[origin + 1];
    ends[index] = x.geometryScale.normalize(lineData[index]) ?? starts[index];
    ends[index + 1] = y.geometryScale.normalize(lineData[index + 1]) ?? starts[index + 1];
  }

  const painted = { ...batch, positions, identityIndices, retainedIDs, lineData,
    offsets: Uint32Array.of(0, identityIndices.length) };
  return (progress: number) => {
    for (let index = 0; index < positions.length; index++) positions[index] = mix(starts[index], ends[index], progress);
    return painted;
  };
}

export function createChartFrameTween(previous: ChartPaintFrame, next: ChartProjection, navigating = false,
  scrollingAxis?: ChartAxisLayout["axis"]["id"]) {
  if (!sameChartViewport(previous, next) || previous.coordinate !== next.coordinate) return;
  if ([previous, next].some(frame => frame.batches.some(batch => batch.type === "polyline" && batch.draw && batch.hit !== "radial"))) return;

  const oldAxes = new Map(previous.layout?.axes.map(axis => [axis.axis.id, axis]));
  // A distant reset has no shared window to slide through.
  if (navigating && next.layout?.axes.some(({ axis, descriptor }) => {
    const before = oldAxes.get(axis.id);
    if (axis.orientation !== "x" || axis.scale === "categorical" || before?.axis.scale !== axis.scale) return false;
    const from = before.descriptor.geometryDomain;
    const to = descriptor.geometryDomain;
    return from.maximum <= to.minimum || to.maximum <= from.minimum;
  })) return;

  const layout = next.layout;
  const previousPlot = previous.layout?.plot;
  const axes = layout?.axes.map(axis => {
    const old = oldAxes.get(axis.axis.id);
    if (old && previousPlot && old.axis.orientation === axis.axis.orientation) {
      return tickTransition(old, axis, previousPlot, axis.axis.id === scrollingAxis);
    }
    return () => axis;
  });
  const previousLayerIndices = new Map(previous.layerRevisions?.map(({ layerID }, index) => [layerID, index]));
  const previousBatches = new Map(previous.batches.map(batch => [`${batch.layerIndex}:${batch.part ?? 0}`, batch]));
  const fromBatch = (batch: ChartProjectionBatch) => {
    const layerID = next.layerRevisions?.[batch.layerIndex]?.layerID;
    const previousLayer = layerID === undefined ? batch.layerIndex : previousLayerIndices.get(layerID);
    return previousBatches.get(`${previousLayer}:${batch.part ?? 0}`);
  };
  const compound = new Map<ChartProjectionBatch, NonNullable<ReturnType<typeof compoundMarkTween>>>();
  for (const batch of next.batches) {
    if (batch.type !== "polygon" && !(batch.type === "polyline" && batch.draw)) continue;
    // Keep the marks together when the renderer changes the packed topology.
    const tween = compoundMarkTween(previous, fromBatch(batch), next, batch);
    if (!tween) return;
    compound.set(batch, tween);
  }
  let hasAnimatedMarks = compound.size > 0;
  const plans = next.batches.map(batch => {
    const tween = compound.get(batch);
    if (tween) return tween;
    const geometry = batchGeometry(batch);
    if (!geometry) return () => batch;

    const previousBatch = fromBatch(batch);
    const previousGeometry = previousBatch?.type === batch.type ? batchGeometry(previousBatch) : undefined;
    const oldPositions = new Map<DatumID, { values: Float32Array; offset: number }>();
    if (previousBatch && previousGeometry) {
      const { values, stride } = previousGeometry;
      for (let offset = 0; offset < values.length; offset += stride) {
        const id = paintDatumID(previous, previousBatch, offset / stride);
        if (id !== undefined) oldPositions.set(id, { values, offset });
      }
    }
    const data = getChartDataBatch(next, batch);
    const x = layout?.axes.find(({ axis }) => axis.id === data?.xAxisID)
      ?? layout?.axes.find(({ axis }) => axis.orientation === "x");
    const y = layout?.axes.find(({ axis }) => axis.id === data?.yAxisID)
      ?? layout?.axes.find(({ axis }) => axis.orientation === "y");
    const bar = batch.type === "rectangle" && batch.hit !== "exact";
    const horizontal = batch.type === "rectangle" && batch.hit ? batch.hit === "category-y" : y?.axis.scale === "categorical";
    const categoryAxis = horizontal ? y : x;
    const valueAxis = horizontal ? x : y;
    const categoricalBars = bar && categoryAxis?.axis.scale === "categorical";
    const categoryOffset = horizontal ? 1 : 0;
    const valueOffset = horizontal ? 0 : 1;
    const zero = bar ? valueAxis?.geometryScale.normalize(0) : undefined;
    const oldValueAxis = categoricalBars && valueAxis ? oldAxes.get(valueAxis.axis.id) : undefined;
    const easeExistingBars = oldValueAxis && valueAxis && sameChartAxis(oldValueAxis.axis, valueAxis.axis);
    const barTravel = categoricalBars && categoryAxis
      ? categoryTravel(oldAxes.get(categoryAxis.axis.id), categoryAxis, categoryAxis.axis.id === scrollingAxis)
      : 0;
    const rawCells = batch.type === "cell" && !batch.reduction;
    const scrollX = rawCells && x ? categoryTravel(oldAxes.get(x.axis.id), x, x.axis.id === scrollingAxis) : 0;
    const scrollY = rawCells && y ? categoryTravel(oldAxes.get(y.axis.id), y, y.axis.id === scrollingAxis) : 0;
    const oldX = x && oldAxes.get(x.axis.id);
    const oldY = y && oldAxes.get(y.axis.id);
    const lineData = data?.geometry.type === "polyline" ? data.geometry.positions : undefined;
    const shift = oldX && x ? timeWindowShift(oldX, x) : undefined;
    const movingLineWindow = batch.type === "polyline" && oldX && x
      && x.axis.scale !== "categorical" && oldX.axis.scale === x.axis.scale
      && (navigating || (shift !== undefined && (shift !== 0 || previousBatch?.lineData !== undefined)));
    const { key, stride, values: target } = geometry;
    const from = target.slice();
    const values = target.slice();
    const frame = { ...batch, [key]: values };
    const easedBarOffsets: number[] = [];
    let anchor: { values: Float32Array; offset: number } | undefined;
    let anchorX: number | undefined;
    for (let index = 0; index < target.length; index += stride) {
      const id = next.identities[batch.identityIndices[index / stride]];
      const known = id !== undefined ? oldPositions.get(id) : undefined;
      if (known) {
        hasAnimatedMarks = true;
        anchor = known;
        anchorX = movingLineWindow && lineData ? oldX.scale.normalize(lineData[index]) ?? undefined : undefined;
        for (let offset = 0; offset < stride; offset++) from[index + offset] = known.values[known.offset + offset];
        const offset = index + valueOffset;
        // A change to the value axis keeps the existing bars in step with its grid.
        if (easeExistingBars && (from[offset] !== target[offset] || from[offset + 2] !== target[offset + 2])) {
          easedBarOffsets.push(offset);
        }
      } else if (batch.type === "polyline" && anchor && !movingLineWindow && previous.generation !== next.generation) {
        from[index] = anchor.values[anchor.offset];
        from[index + 1] = anchor.values[anchor.offset + 1];
      } else if (batch.type === "point" || batch.type === "polyline") {
        const xValue = movingLineWindow && lineData ? lineData[index] : x?.scale.invert(target[index]);
        const yValue = movingLineWindow && lineData && y?.axis.scale !== "categorical"
          ? lineData[index + 1] : y?.scale.invert(target[index + 1]);
        if (xValue != null) {
          const origin = oldX?.scale.normalize(xValue) ?? target[index];
          const offset = anchorX !== undefined && anchor ? anchor.values[anchor.offset] - anchorX : 0;
          from[index] = origin + offset;
        }
        if (yValue != null) from[index + 1] = oldY?.scale.normalize(yValue) ?? target[index + 1];
      } else if (bar) {
        const offset = index + valueOffset;
        from[offset] = barBaseline(target[offset], target[offset + 2], zero, horizontal);
        from[offset + 2] = 0;
        if (categoricalBars) {
          from[index + categoryOffset] += barTravel;
          easedBarOffsets.push(offset);
        }
      } else if (batch.type === "arc") {
        from[index + 5] = from[index + 4];
      } else if (batch.type === "cell") {
        from[index] += scrollX;
        from[index + 1] += scrollY;
      }
    }

    function interpolate(output: Float32Array, progress: number) {
      for (let index = 0; index < target.length; index++) output[index] = mix(from[index], target[index], progress);
      const sizeProgress = easeInOutChartProgress(progress);
      for (const offset of easedBarOffsets) {
        output[offset] = mix(from[offset], target[offset], sizeProgress);
        output[offset + 2] = mix(from[offset + 2], target[offset + 2], sizeProgress);
      }
    }

    if (movingLineWindow && batch.offsets.length === 2 && lineData?.length && y && oldY?.axis.scale === y.axis.scale
      && y.axis.scale !== "categorical") {
      const tween = retainLineEdges(previous, previousBatch, batch, lineData, from, x, y);
      if (tween) return tween;
    }

    if (categoricalBars && previous.generation !== next.generation) {
      const previousBars = previousBatch;
      if (previousBars?.type === "rectangle") {
        const active = new Set(Array.from(batch.identityIndices, index => next.identities[index]));
        const departing: { id: DatumID; rectangle: Float32Array; baseline: number }[] = [];
        for (let index = 0; index < previousBars.identityIndices.length; index++) {
          const id = paintDatumID(previous, previousBars, index);
          if (id === undefined || active.has(id)) continue;
          const origin = index * CHART_RECTANGLE_STRIDE;
          const [x, y, width, height] = previousBars.rectangles.subarray(origin, origin + CHART_RECTANGLE_STRIDE);
          if (width <= 0 || height <= 0 || !intersectsChartPlot(previousPlot, x, y, width, height)) continue;
          const rectangle = previousBars.rectangles.slice(origin, origin + CHART_RECTANGLE_STRIDE);
          const baseline = barBaseline(rectangle[valueOffset], rectangle[valueOffset + 2], zero, horizontal);
          departing.push({ id, rectangle, baseline });
        }
        if (departing.length) {
          hasAnimatedMarks = true;
          const rectangles = new Float32Array(target.length + departing.length * CHART_RECTANGLE_STRIDE);
          const identityIndices = new Uint32Array(batch.identityIndices.length + departing.length).fill(paintOnlyIndex);
          identityIndices.set(batch.identityIndices);
          // Keep exits in the paint frame so a reversal can resume them from their visible geometry.
          const retainedIDs = new Map(departing.map(({ id }, index) => [batch.identityIndices.length + index, id]));
          const painted = { ...batch, rectangles, identityIndices, retainedIDs };
          return (progress: number) => {
            interpolate(rectangles, progress);
            const collapse = easeInOutChartProgress(progress);
            for (const [index, { rectangle, baseline }] of departing.entries()) {
              const offset = target.length + index * CHART_RECTANGLE_STRIDE;
              rectangles.set(rectangle, offset);
              rectangles[offset + categoryOffset] -= barTravel * progress;
              rectangles[offset + valueOffset] = mix(rectangle[valueOffset], baseline, collapse);
              rectangles[offset + valueOffset + 2] = mix(rectangle[valueOffset + 2], 0, collapse);
            }
            return painted;
          };
        }
      }
    }
    const previousCell = scrollX || scrollY ? previousBatch : undefined;
    if (batch.type === "cell" && previousCell?.type === "cell") {
      const nextIds = new Set(Array.from(batch.identityIndices, index => next.identities[index]));
      const exiting: { id: DatumID; origin: number }[] = [];
      for (let item = 0; item < previousCell.identityIndices.length; item++) {
        const id = paintDatumID(previous, previousCell, item);
        if (id === undefined || nextIds.has(id)) continue;
        const origin = item * CHART_CELL_STRIDE;
        const [x, y, width, height] = previousCell.cells.subarray(origin, origin + CHART_CELL_STRIDE);
        if (intersectsChartPlot(previousPlot, x, y, width, height)) exiting.push({ id, origin });
      }
      const cells = new Float32Array(target.length + exiting.length * CHART_CELL_STRIDE);
      const identityIndices = new Uint32Array(batch.identityIndices.length + exiting.length).fill(paintOnlyIndex);
      identityIndices.set(batch.identityIndices);
      const retainedIDs = new Map(exiting.map(({ id }, index) => [batch.identityIndices.length + index, id]));
      const painted = { ...batch, cells, identityIndices, retainedIDs };
      return (progress: number) => {
        interpolate(cells, progress);
        for (const [item, { origin }] of exiting.entries()) {
          const offset = target.length + item * CHART_CELL_STRIDE;
          cells.set(previousCell.cells.subarray(origin, origin + CHART_CELL_STRIDE), offset);
          cells[offset] -= scrollX * progress;
          cells[offset + 1] -= scrollY * progress;
        }
        return painted;
      };
    }
    return (progress: number) => {
      interpolate(values, progress);
      return frame;
    };
  });
  if (!hasAnimatedMarks && sameChartAxes(previous, next)) return;

  // These are drawing buffers. Neither the source projection nor the controller is changed.
  return (progress: number): ChartPaintFrame => ({
    ...next,
    layout: layout && axes ? { ...layout, axes: axes.map(frame => frame(progress)) } : undefined,
    batches: plans.map(frame => frame(progress)),
  });
}
