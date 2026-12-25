export interface ScaleProps {
  step?: number | undefined
  majorEvery?: number | undefined
  unit?: string | undefined
  label?: string | undefined
  formatLabel?: ((value: number) => string) | undefined
}

/** An angular scale. Values and rotation are in degrees, increasing counterclockwise. */
export interface AngleScaleProps extends ScaleProps {
  /** First angle, defaulting to zero. */
  start?: number | undefined
  /** Last angle, up to one turn after start. Defaults to start plus 180°. */
  end?: number | undefined
  /** Counterclockwise rotation of the zero direction, measured from the right. */
  rotation?: number | undefined
}

/** Distance along an SVG path. With no calibrated length, the scale uses SVG user units. */
export interface PathScaleProps extends ScaleProps {
  d: string
  /** Source bounds as min X, min Y, width and height. The path bounds are measured when omitted. */
  viewBox?: readonly [number, number, number, number] | undefined
  /** The calibrated reading at the path end. Defaults to the SVG path length. */
  length?: number | undefined
}

/** A three-axis scale with Z up. Camera angles are in degrees. */
export interface CoordinateAxesProps extends ScaleProps {
  /** Model lengths of X, Y and Z, defaulting to 100 units each. */
  size?: { x: number; y: number; z: number } | undefined
  /** View direction around the Z axis, from positive Y toward positive X. */
  azimuth?: number | undefined
  /** View direction above the XY plane, between −90° and 90°. */
  elevation?: number | undefined
  /** Screen projection, defaulting to orthographic. */
  projection?: 'orthographic' | 'perspective' | undefined
}

export type ScaleGeometry =
  | (AngleScaleProps & { type: 'angle' })
  | (PathScaleProps & { type: 'path' })
  | (CoordinateAxesProps & { type: 'space' })

export interface RulerProps extends ScaleProps {
  /** The value at the left or top edge, where the marks are counted from. Default 0. */
  start?: number | undefined
  /** The value at the other edge. */
  end: number
  /** Puts `start` at the right or bottom edge and counts away from it. */
  reverse?: boolean | undefined
  orientation?: 'horizontal' | 'vertical' | undefined
}

/** A range that goes down is the same scale as one that goes up from the other edge. */
export function ascendingRange({ start = 0, end, reverse = false }: Pick<RulerProps, 'start' | 'end' | 'reverse'>) {
  return end < start ? { start: end, end: start, reverse: !reverse } : { start, end, reverse }
}

export const defaultRulerStep = 5
export const defaultRulerMajorEvery = 5

export function rulerMajorEvery(value = defaultRulerMajorEvery) {
  return Number.isFinite(value) ? Math.max(1, Math.floor(value)) : defaultRulerMajorEvery
}

function niceStep(minimum: number) {
  if (!Number.isFinite(minimum) || minimum <= 0) return defaultRulerStep
  const magnitude = 10 ** Math.floor(Math.log10(minimum))
  const factor = minimum / magnitude
  return (factor <= 1 ? 1 : factor <= 2 ? 2 : factor <= 5 ? 5 : 10) * magnitude
}

export function rulerSpacing(pixelsPerUnit: number, axis: Pick<ScaleProps, 'step' | 'majorEvery'>) {
  const majorEvery = rulerMajorEvery(axis.majorEvery)
  const minimum = Math.max(6, 40 / majorEvery) / pixelsPerUnit
  const step = axis.step !== undefined && axis.step > 0 && Number.isFinite(axis.step)
    ? axis.step * Math.max(1, niceStep(minimum / axis.step))
    : niceStep(minimum)
  return { step, majorEvery }
}

interface RulerTickOptions {
  start: number
  end: number
  step: number
  majorEvery?: number | undefined
  formatLabel?: ((value: number) => string) | undefined
  endMark?: 'include' | 'omit' | undefined
  /** Measures the positions from the other edge. */
  reverse?: boolean | undefined
}

export function rulerTicks({ start, end, step, majorEvery, formatLabel, endMark, reverse }: RulerTickOptions) {
  const range = end - start
  const steps = range / step
  if (range <= 0 || step <= 0 || !Number.isFinite(step) || !Number.isFinite(steps)) return []

  const tolerance = Number.EPSILON * Math.max(1, steps)
  const intervals = Math.floor(steps + tolerance)
  const majorInterval = rulerMajorEvery(majorEvery)
  // For dense inputs, thin whole major intervals to retain their alignment.
  const stride = intervals > 500 ? majorInterval * Math.ceil(intervals / majorInterval / 500) : 1

  function mark(position: number, coordinate: number, major: boolean, edge?: 'start' | 'end') {
    const value = Number(coordinate.toPrecision(12))
    const label = major ? (formatLabel?.(value) ?? String(value)) : undefined
    return { position: reverse ? 1 - position : position, value, major, edge, label }
  }

  const ticks = Array.from({ length: Math.floor(intervals / stride) + 1 }, (_, index) => {
    const intervalIndex = index * stride
    if (index === 0) return mark(0, start, true, 'start')
    const atEnd = Math.abs(intervalIndex - steps) <= tolerance
    const major = intervalIndex % majorInterval === 0
    return atEnd ? mark(1, end, major || endMark === 'include', 'end')
      : mark(intervalIndex / steps, start + intervalIndex * step, major)
  })
  if (ticks.at(-1)?.edge === 'end') {
    if (endMark === 'omit') ticks.pop()
  } else if (endMark === 'include') {
    ticks.push(mark(1, end, true, 'end'))
  }
  return ticks
}
