import type { MediaPointerAdmission } from "@sectile/vue/media-gesture";

/** The coordinate origin and tick labels for one axis. */
export interface RulerAxisOptions {
  start?: number;
  step?: number;
  majorEvery?: number;
  label?: string;
  formatLabel?: (value: number) => string;
}

/** The displacement from the center in CSS pixels and the zoom percentage. */
export interface RulerView {
  x: number;
  y: number;
  zoom: number;
}

/** An angular scale. Values and rotation are in degrees, increasing counterclockwise. */
export interface RulerAngleGeometry {
  type: "angle";
  /** First angle, defaulting to zero. */
  start?: number;
  /** Last angle, up to one turn after start. Defaults to start plus 180°. */
  end?: number;
  /** Counterclockwise rotation of the zero direction, measured from the right. */
  rotation?: number;
}

/** Distance along an SVG path. With no calibrated length, the scale uses SVG user units. */
export interface RulerPathGeometry {
  type: "path";
  d: string;
  /** Source bounds as min X, min Y, width and height. The path bounds are measured when omitted. */
  viewBox?: readonly [number, number, number, number];
  /** The calibrated reading at the path end. Defaults to the SVG path length. */
  length?: number;
}

/** A three-axis scale with Z up. Camera angles are in degrees. */
export interface RulerSpaceGeometry {
  type: "space";
  /** Model lengths of X, Y and Z, defaulting to 100 units each. */
  size?: { x: number; y: number; z: number };
  /** View direction around the Z axis, from positive Y toward positive X. */
  azimuth?: number;
  /** View direction above the XY plane, between −90° and 90°. */
  elevation?: number;
  /** Screen projection, defaulting to orthographic. */
  projection?: "orthographic" | "perspective";
}

export type RulerGeometry = RulerAngleGeometry | RulerPathGeometry | RulerSpaceGeometry;

export interface RulerAxisProps extends RulerAxisOptions {
  end: number;
  orientation?: "horizontal" | "vertical";
}

export interface RulerSurfaceProps {
  width: number;
  height: number;
  unit?: string;
  x?: RulerAxisOptions;
  y?: RulerAxisOptions;
  label?: string;
  fill?: boolean;
  showRulers?: boolean;
  interactive?: boolean;
  controls?: boolean;
  grid?: boolean;
  pixelsPerUnit?: number;
  zoomLimits?: { min: number; max: number };
  admitPointer?: (input: MediaPointerAdmission) => boolean;
}

export const defaultRulerStep = 5;
export const defaultRulerMajorEvery = 5;

export function rulerMajorEvery(value = defaultRulerMajorEvery) {
  return Number.isFinite(value) ? Math.max(1, Math.floor(value)) : defaultRulerMajorEvery;
}

function niceStep(minimum: number) {
  if (!Number.isFinite(minimum) || minimum <= 0) return defaultRulerStep;
  const magnitude = 10 ** Math.floor(Math.log10(minimum));
  const factor = minimum / magnitude;
  return (factor <= 1 ? 1 : factor <= 2 ? 2 : factor <= 5 ? 5 : 10) * magnitude;
}

export function rulerSpacing(pixelsPerUnit: number, axis: RulerAxisOptions) {
  const majorEvery = rulerMajorEvery(axis.majorEvery);
  const minimum = Math.max(6, 40 / majorEvery) / pixelsPerUnit;
  const step = axis.step !== undefined && axis.step > 0 && Number.isFinite(axis.step)
    ? axis.step * Math.max(1, niceStep(minimum / axis.step))
    : niceStep(minimum);
  return { step, majorEvery };
}

interface RulerTickOptions {
  start: number;
  end: number;
  step: number;
  majorEvery?: number;
  formatLabel?: (value: number) => string;
  endMark?: "include" | "omit";
}

export function rulerTicks({ start, end, step, majorEvery, formatLabel, endMark }: RulerTickOptions) {
  const range = end - start;
  const steps = range / step;
  if (range <= 0 || step <= 0 || !Number.isFinite(step) || !Number.isFinite(steps)) return [];

  const tolerance = Number.EPSILON * Math.max(1, steps);
  const intervals = Math.floor(steps + tolerance);
  const majorInterval = rulerMajorEvery(majorEvery);
  // For dense inputs, thin whole major intervals to retain their alignment.
  const stride = intervals > 500 ? majorInterval * Math.ceil(intervals / majorInterval / 500) : 1;

  function mark(position: number, coordinate: number, major: boolean, edge?: "start" | "end") {
    const value = Number(coordinate.toPrecision(12));
    return { position, value, major, edge, label: major ? (formatLabel?.(value) ?? String(value)) : undefined };
  }

  const ticks = Array.from({ length: Math.floor(intervals / stride) + 1 }, (_, index) => {
    const intervalIndex = index * stride;
    if (index === 0) return mark(0, start, true, "start");
    const atEnd = Math.abs(intervalIndex - steps) <= tolerance;
    const major = intervalIndex % majorInterval === 0;
    return atEnd ? mark(1, end, major || endMark === "include", "end")
      : mark(intervalIndex / steps, start + intervalIndex * step, major);
  });
  if (ticks.at(-1)?.edge === "end") {
    if (endMark === "omit") ticks.pop();
  } else if (endMark === "include") {
    ticks.push(mark(1, end, true, "end"));
  }
  return ticks;
}
