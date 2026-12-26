import type { AngleScaleProps, CoordinateAxesProps, PathScaleProps } from './ruler-options'

interface Point {
  x: number
  y: number
}

interface Size {
  width: number
  height: number
}

interface Bounds extends Point, Size {}

interface RulerTrack {
  start: number
  end: number
  length: number
  closed?: boolean
  sample: (progress: number) => { point: Point; normal: Point }
}

interface GeometryLayout {
  tracks: RulerTrack[]
  outline?: string
  guides?: string | undefined
  origin?: Point
  pathTransform?: string
  axisNames?: { name: string; point: Point; normal: Point }[]
}

interface PathMeasurement {
  element: SVGPathElement
  length: number
  bounds: Bounds
}

const radians = Math.PI / 180
const emptyLayout: GeometryLayout = { tracks: [] }

export function svgNumber(value: number) {
  // Math results can differ by a few floating-point digits between runtimes.
  return Number(value.toFixed(6))
}

function coordinate(point: Point) {
  return `${svgNumber(point.x)} ${svgNumber(point.y)}`
}

function line(start: Point, end: Point) {
  return `M ${coordinate(start)} L ${coordinate(end)}`
}

function distance(a: Point, b: Point) {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

function leftNormal(a: Point, b: Point) {
  const length = distance(a, b)
  return length > 0 ? { x: (b.y - a.y) / length, y: (a.x - b.x) / length } : { x: 0, y: -1 }
}

export function rulerLabelAngle(normal: Point) {
  // Read along the tangent and keep the text upright in either track direction.
  const angle = Math.atan2(normal.x, -normal.y) / radians
  if (angle >= 90) return angle - 180
  if (angle < -90) return angle + 180
  return angle
}

function boundsOf(points: readonly Point[]): Bounds {
  const xs = points.map(point => point.x)
  const ys = points.map(point => point.y)
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }
}

function fitBounds(bounds: Bounds, viewport: Size) {
  const padding = Math.min(36, viewport.width / 4, viewport.height / 4)
  const scale = Math.min(
    bounds.width > 0 ? (viewport.width - padding * 2) / bounds.width : Infinity,
    bounds.height > 0 ? (viewport.height - padding * 2) / bounds.height : Infinity,
  )
  const factor = Number.isFinite(scale) ? scale : 1
  const x = (viewport.width - bounds.width * factor) / 2 - bounds.x * factor
  const y = (viewport.height - bounds.height * factor) / 2 - bounds.y * factor
  return {
    scale: factor, x, y,
    project: (point: Point): Point => ({ x: x + point.x * factor, y: y + point.y * factor }),
  }
}

export function angularRulerLayout(geometry: AngleScaleProps, viewport: Size): GeometryLayout {
  const start = geometry.start ?? 0
  const end = geometry.end ?? start + 180
  const rotation = geometry.rotation ?? 0
  const span = end - start
  if (!(span > 0 && span <= 360) || !Number.isFinite(rotation)) return emptyLayout

  const from = (start % 360 + rotation % 360) % 360
  const to = from + span
  const zero = { x: 0, y: 0 }
  const vector = (degrees: number) => ({ x: Math.cos(degrees * radians), y: -Math.sin(degrees * radians) })
  const extremes = [zero, vector(from), vector(to)]
  for (let cardinal = Math.ceil(from / 90) * 90; cardinal < to; cardinal += 90) extremes.push(vector(cardinal))
  const fit = fitBounds(boundsOf(extremes), viewport)

  const origin = fit.project(zero)
  const first = fit.project(vector(from))
  const last = fit.project(vector(to))
  const closed = span === 360
  const radius = svgNumber(fit.scale)
  const arc = (point: Point, large: boolean) => `A ${radius} ${radius} 0 ${large ? 1 : 0} 0 ${coordinate(point)}`
  return {
    origin,
    guides: closed ? undefined : `${line(first, origin)} L ${coordinate(last)}`,
    outline: `M ${coordinate(first)} ${closed ? `${arc(fit.project(vector(from + 180)), false)} ${arc(first, false)}` : arc(last, span > 180)}`,
    tracks: [{
      start, end, closed, length: span * radians * fit.scale,
      sample(progress) {
        const normal = vector(from + span * progress)
        return { point: fit.project(normal), normal }
      },
    }],
  }
}

export function measureRulerPath(element: SVGPathElement): PathMeasurement | null {
  try {
    const length = element.getTotalLength()
    if (!(length > 0) || !Number.isFinite(length)) return null
    const { x, y, width, height } = element.getBBox()
    if (![x, y, width, height].every(Number.isFinite)) return null
    return { element, length, bounds: { x, y, width, height } }
  } catch {
    return null
  }
}

export function pathRulerLayout(geometry: PathScaleProps, viewport: Size, path: PathMeasurement | null): GeometryLayout {
  const [x, y, width, height] = geometry.viewBox ?? []
  const authoredBounds = x !== undefined && y !== undefined && width !== undefined && height !== undefined
    && [x, y, width, height].every(Number.isFinite) && width > 0 && height > 0 ? { x, y, width, height } : undefined
  const fit = fitBounds(authoredBounds ?? path?.bounds ?? { x: 0, y: 0, width: 100, height: 100 }, viewport)
  // The scale multiplies coordinates of any size, so its digits count from the first one that is not zero.
  const pathTransform = `translate(${coordinate(fit)}) scale(${Number(fit.scale.toPrecision(12))})`
  const end = geometry.length ?? (path ? Number(path.length.toPrecision(6)) : 0)
  if (!path || !(end > 0) || !Number.isFinite(end)) return { pathTransform, tracks: [] }

  const pointAt = (offset: number) => path.element.getPointAtLength(offset)
  const closed = distance(pointAt(0), pointAt(path.length)) <= path.length * 1e-6
  const delta = path.length / 10_000
  return {
    pathTransform,
    tracks: [{
      start: 0, end, closed, length: path.length * fit.scale,
      sample(progress) {
        const offset = progress * path.length
        const before = pointAt(Math.max(0, offset - delta))
        const after = pointAt(Math.min(path.length, offset + delta))
        return { point: fit.project(pointAt(offset)), normal: leftNormal(before, after) }
      },
    }],
  }
}

export function spatialRulerLayout(geometry: CoordinateAxesProps, viewport: Size): GeometryLayout {
  const { x, y, z } = geometry.size ?? { x: 100, y: 100, z: 100 }
  const dimensions = [x, y, z] as const
  const azimuth = (geometry.azimuth ?? 35) * radians
  const elevation = Math.max(-90, Math.min(90, geometry.elevation ?? 25)) * radians
  if (!dimensions.every(value => value > 0 && Number.isFinite(value)) || ![azimuth, elevation].every(Number.isFinite)) return emptyLayout

  const yawCos = Math.cos(azimuth)
  const yawSin = Math.sin(azimuth)
  const pitchCos = Math.cos(elevation)
  const pitchSin = Math.sin(elevation)
  const maxDimension = Math.max(...dimensions)
  function project(xRatio: number, yRatio: number, zRatio: number): Point {
    // Work around the center, normalizing by the longest dimension so camera distance is scale-independent.
    const worldX = (xRatio - 0.5) * (x / maxDimension)
    const worldY = (yRatio - 0.5) * (y / maxDimension)
    const worldZ = (zRatio - 0.5) * (z / maxDimension)
    const forward = worldX * yawSin + worldY * yawCos
    const depth = forward * pitchCos + worldZ * pitchSin
    const perspective = geometry.projection === 'perspective' ? 2.5 / (2.5 - depth) : 1
    return {
      x: (worldX * yawCos - worldY * yawSin) * perspective,
      y: (forward * pitchSin - worldZ * pitchCos) * perspective,
    }
  }

  const corners = Array.from({ length: 8 }, (_, mask) => project(mask & 1, (mask >> 1) & 1, (mask >> 2) & 1))
  const fit = fitBounds(boundsOf(corners), viewport)
  const vertices = corners.map(fit.project)
  const origin = vertices[0]!
  const center = fit.project(project(0.5, 0.5, 0.5))
  const axes = (['X', 'Y', 'Z'] as const).flatMap((name, index) => {
    const end = vertices[1 << index]!
    const length = distance(origin, end)
    if (length < 1) return []
    const normal = leftNormal(origin, end)
    const inward = normal.x * (center.x - origin.x) + normal.y * (center.y - origin.y) > 0
    const outward = inward ? { x: -normal.x, y: -normal.y } : normal
    const track: RulerTrack = {
      start: 0, end: dimensions[index]!, length,
      sample(progress) {
        const point = fit.project(project(index === 0 ? progress : 0, index === 1 ? progress : 0, index === 2 ? progress : 0))
        return { point, normal: outward }
      },
    }
    return [{
      track, outline: line(origin, end), name,
      point: { x: end.x + (end.x - origin.x) / length * 14, y: end.y + (end.y - origin.y) / length * 14 },
      normal: outward,
    }]
  })

  const guides = vertices.flatMap((vertex, mask) => [1, 2, 4].flatMap(bit =>
    (mask & bit) === 0 ? [line(vertex, vertices[mask | bit]!)] : [])).join(' ')
  return {
    origin, guides,
    outline: axes.map(axis => axis.outline).join(' '),
    tracks: axes.map(axis => axis.track),
    axisNames: axes.map(({ name, point, normal }) => ({ name, point, normal })),
  }
}
