import type { ChartAxisLayout } from '@sectile/chart/layout'
import type { Result } from '@sectile/core/result'
import { invalidRenderer } from '../chart.result.js'
import { normalizeRenderStyle } from '../chart.style.js'
import { chartPaintBatches, movingClip, polygonPaint, polygonRuns } from './batches.js'
import type {
  ChartDataBatch,
  ChartDataGeometry,
  ChartProjection,
  ChartProjectionBatch,
} from '@sectile/chart/projection'
import type { ChartFrame, ChartFrameBatch } from '@sectile/chart/motion'
import type {
  ChartRenderer,
  ChartRenderStyle,
  ChartRendererCapabilities,
  ChartRendererDiagnostics,
  NormalizedChartRenderStyle,
} from '../chart.contracts.js'

export class Canvas2DChartRenderer implements ChartRenderer {
  public readonly capabilities: ChartRendererCapabilities = Object.freeze({
    canvas2d: true,
    webgl2: false,
    asynchronousGPUTiming: false,
  })
  readonly #context: CanvasRenderingContext2D
  #style: NormalizedChartRenderStyle
  #diagnostics: ChartRendererDiagnostics = Object.freeze({ mode: 'canvas2d', uploadedBytes: 0, drawCalls: 0, liveResources: 1 })
  #active = true

  public constructor(context: CanvasRenderingContext2D, style: NormalizedChartRenderStyle) {
    this.#context = context
    this.#style = style
  }

  public setStyle(style: ChartRenderStyle): Result<boolean> {
    if (!this.#active) return invalidRenderer('Chart renderer is disconnected.')
    const next = normalizeRenderStyle(style, this.#style); if (!next.ok) return next
    const changed = next.value !== this.#style; this.#style = next.value
    return { ok: true, value: changed }
  }

  public render(projection: ChartFrame, batches?: readonly ChartProjectionBatch[]): void {
    if (!this.#active) return
    const context = this.#context
    const ratio = projection.viewport.devicePixelRatio ?? 1
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    context.clearRect(0, 0, projection.viewport.width, projection.viewport.height)
    context.fillStyle = rgba(this.#style.color)
    context.strokeStyle = context.fillStyle
    context.lineWidth = this.#style.lineWidth
    const ordered = chartPaintBatches(projection, batches, this.#style.color)
    const axes = new Map(projection.layout?.axes.map((axis) => [axis.axis.id, axis]) ?? [])
    const clip = movingClip(projection, this.#style)
    let uploadedBytes = 0
    if (clip !== undefined) context.save()
    try {
      if (clip !== undefined) {
        context.beginPath()
        context.rect(clip.x, clip.y, clip.width, clip.height)
        context.clip()
      }
      for (const entry of ordered) {
        if (entry.kind === 'data') {
          uploadedBytes += dataBatchBytes(entry.batch)
          drawDataBatch(context, entry.batch, axes, projection, this.#style)
        } else {
          uploadedBytes += batchBytes(entry.batch)
          drawScreenBatch(context, entry.batch, this.#style.pointRadius, this.#style.color)
        }
      }
    } finally {
      if (clip !== undefined) context.restore()
    }
    this.#diagnostics = Object.freeze({ mode: 'canvas2d', uploadedBytes, drawCalls: ordered.length, liveResources: 1 })
  }

  public getDiagnostics(): ChartRendererDiagnostics { return this.#diagnostics }
  public flush(): void {}
  public disconnect(): void {
    if (!this.#active) return
    this.#active = false
    this.#diagnostics = Object.freeze({ ...this.#diagnostics, liveResources: 0 })
  }
}

function drawDataBatch(
  context: CanvasRenderingContext2D,
  batch: ChartDataBatch,
  axes: ReadonlyMap<unknown, ChartAxisLayout>,
  projection: ChartProjection,
  style: NormalizedChartRenderStyle,
): void {
  const geometry = batch.geometry
  if (geometry.type === 'arc') {
    drawDataArcs(context, geometry.arcs, batch.colors, projection, style.color)
    return
  }
  const xAxis = axes.get(batch.xAxisID)
  const yAxis = axes.get(batch.yAxisID)
  if (xAxis === undefined || yAxis === undefined) return
  if (geometry.type === 'point') {
    for (let offset = 0, primitive = 0; offset < geometry.positions.length; offset += 2, primitive += 1) {
      const x = xAxis.geometryScale.normalize(geometry.positions[offset] as number)
      const y = yAxis.geometryScale.normalize(geometry.positions[offset + 1] as number)
      if (x === null || y === null) continue
      setFill(context, batch.colors, primitive, style.color)
      context.beginPath()
      context.arc(x, y, style.pointRadius, 0, Math.PI * 2)
      context.fill()
    }
    return
  }
  if (geometry.type === 'polyline') {
    const offsets = geometry.offsets ?? Uint32Array.of(0, geometry.positions.length / 2)
    for (let line = 0; line + 1 < offsets.length; line += 1) {
      const start = offsets[line] as number
      const end = offsets[line + 1] as number
      if (start >= end) continue
      const x = xAxis.geometryScale.normalize(geometry.positions[start * 2] as number)
      const y = yAxis.geometryScale.normalize(geometry.positions[start * 2 + 1] as number)
      if (x === null || y === null) continue
      setStroke(context, batch.colors, start, style.color)
      context.beginPath()
      context.moveTo(x, y)
      for (let index = start + 1; index < end; index += 1) {
        const nextX = xAxis.geometryScale.normalize(geometry.positions[index * 2] as number)
        const nextY = yAxis.geometryScale.normalize(geometry.positions[index * 2 + 1] as number)
        if (nextX !== null && nextY !== null) context.lineTo(nextX, nextY)
      }
      context.stroke()
    }
    return
  }
  if (geometry.type !== 'rectangle' && geometry.type !== 'cell') return
  const values = geometry.type === 'rectangle' ? geometry.segments : geometry.bounds
  for (let offset = 0, primitive = 0; offset < values.length; offset += 4, primitive += 1) {
    const x1 = xAxis.geometryScale.normalize(values[offset] as number)
    const y1 = yAxis.geometryScale.normalize(values[offset + 1] as number)
    const x2 = xAxis.geometryScale.normalize(values[offset + 2] as number)
    const y2 = yAxis.geometryScale.normalize(values[offset + 3] as number)
    if (x1 === null || y1 === null || x2 === null || y2 === null) continue
    setFill(context, batch.colors, primitive, style.color)
    context.fillRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1))
  }
}

function drawDataArcs(
  context: CanvasRenderingContext2D,
  arcs: Float64Array,
  colors: Uint8Array | undefined,
  projection: ChartProjection,
  fallback: readonly number[],
): void {
  const x = projection.viewport.width / 2
  const y = projection.viewport.height / 2
  const radius = Math.min(projection.viewport.width, projection.viewport.height) / 2
  for (let offset = 0, primitive = 0; offset < arcs.length; offset += 4, primitive += 1) {
    const inner = (arcs[offset] as number) * radius
    const outer = (arcs[offset + 1] as number) * radius
    const start = arcs[offset + 2] as number
    const end = arcs[offset + 3] as number
    setFill(context, colors, primitive, fallback)
    context.beginPath()
    context.arc(x, y, outer, start, end)
    if (inner > 0) context.arc(x, y, inner, end, start, true)
    else context.lineTo(x, y)
    context.closePath()
    context.fill()
  }
}

function drawScreenBatch(
  context: CanvasRenderingContext2D,
  batch: ChartFrameBatch,
  pointRadius: number,
  fallback: readonly number[],
): void {
  if (batch.type === 'point') {
    const clip = batch.clip
    if (clip !== undefined) context.save()
    try {
      if (clip !== undefined) {
        context.beginPath()
        context.rect(clip.x, clip.y, clip.width, clip.height)
        context.clip()
      }
      for (let offset = 0, primitive = 0; offset < batch.positions.length; offset += 2, primitive += 1) {
        setFill(context, batch.colors, primitive, fallback)
        context.beginPath()
        context.arc(batch.positions[offset] as number, batch.positions[offset + 1] as number, batch.radii?.[primitive] ?? pointRadius, 0, Math.PI * 2)
        context.fill()
      }
    } finally {
      if (clip !== undefined) context.restore()
    }
  } else if (batch.type === 'polyline') {
    if (batch.draw !== undefined) {
      const { segments, colors } = batch.draw
      let paint: string | undefined
      for (let offset = 0; offset < segments.length; offset += 4) {
        const next = colorAt(colors, offset / 4, fallback)
        if (paint !== next) {
          if (paint !== undefined) context.stroke()
          context.strokeStyle = next
          context.beginPath()
          paint = next
        }
        context.moveTo(segments[offset] as number, segments[offset + 1] as number)
        context.lineTo(segments[offset + 2] as number, segments[offset + 3] as number)
      }
      if (paint !== undefined) context.stroke()
      return
    }
    for (let line = 0; line + 1 < batch.offsets.length; line += 1) {
      const start = batch.offsets[line] as number
      const end = batch.offsets[line + 1] as number
      if (start >= end) continue
      setStroke(context, batch.colors, start, fallback)
      context.beginPath()
      context.moveTo(batch.positions[start * 2] as number, batch.positions[start * 2 + 1] as number)
      for (let index = start + 1; index < end; index += 1) {
        context.lineTo(batch.positions[index * 2] as number, batch.positions[index * 2 + 1] as number)
      }
      context.stroke()
    }
  } else if (batch.type === 'polygon') {
    for (const run of polygonRuns(batch)) {
      context.fillStyle = rgba(polygonPaint(batch, fallback, run.opacity))
      context.beginPath()
      for (let index = run.start * 3; index < run.end * 3; index += 3) {
        const first = (batch.triangles[index] as number) * 2
        const second = (batch.triangles[index + 1] as number) * 2
        const third = (batch.triangles[index + 2] as number) * 2
        context.moveTo(batch.positions[first] as number, batch.positions[first + 1] as number)
        context.lineTo(batch.positions[second] as number, batch.positions[second + 1] as number)
        context.lineTo(batch.positions[third] as number, batch.positions[third + 1] as number)
        context.closePath()
      }
      context.fill()
    }
  } else if (batch.type === 'rectangle') {
    drawScreenRectangles(context, batch.rectangles, 4, batch.colors, fallback)
  } else if (batch.type === 'cell') {
    drawScreenRectangles(context, batch.cells, 5, batch.colors, fallback)
  } else {
    for (let offset = 0, primitive = 0; offset < batch.arcs.length; offset += 6, primitive += 1) {
      const x = batch.arcs[offset] as number
      const y = batch.arcs[offset + 1] as number
      const inner = batch.arcs[offset + 2] as number
      const outer = batch.arcs[offset + 3] as number
      setFill(context, batch.colors, primitive, fallback)
      context.beginPath()
      context.arc(x, y, outer, batch.arcs[offset + 4] as number, batch.arcs[offset + 5] as number)
      if (inner > 0) context.arc(x, y, inner, batch.arcs[offset + 5] as number, batch.arcs[offset + 4] as number, true)
      else context.lineTo(x, y)
      context.closePath()
      context.fill()
    }
  }
}

function drawScreenRectangles(
  context: CanvasRenderingContext2D,
  values: Float32Array,
  stride: number,
  colors: Uint8Array | undefined,
  fallback: readonly number[],
): void {
  for (let offset = 0, primitive = 0; offset < values.length; offset += stride, primitive += 1) {
    setFill(context, colors, primitive, fallback)
    context.fillRect(values[offset] as number, values[offset + 1] as number, values[offset + 2] as number, values[offset + 3] as number)
  }
}

function setFill(context: CanvasRenderingContext2D, colors: Uint8Array | undefined, index: number, fallback: readonly number[]): void {
  context.fillStyle = colorAt(colors, index, fallback)
}

function setStroke(context: CanvasRenderingContext2D, colors: Uint8Array | undefined, index: number, fallback: readonly number[]): void {
  context.strokeStyle = colorAt(colors, index, fallback)
}

function colorAt(colors: Uint8Array | undefined, index: number, fallback: readonly number[]): string {
  if (colors === undefined || index * 4 + 3 >= colors.length) return rgba(fallback)
  const offset = index * 4
  return `rgba(${colors[offset]}, ${colors[offset + 1]}, ${colors[offset + 2]}, ${(colors[offset + 3] as number) / 255})`
}

function dataBatchBytes(batch: ChartDataBatch): number {
  return geometryBytes(batch.geometry) + (batch.colors?.byteLength ?? 0)
}

function geometryBytes(geometry: ChartDataGeometry): number {
  if (geometry.type === 'point' || geometry.type === 'polyline') return geometry.positions.byteLength + (geometry.offsets?.byteLength ?? 0)
  if (geometry.type === 'rectangle') return geometry.segments.byteLength
  if (geometry.type === 'cell') return geometry.bounds.byteLength
  return geometry.type === 'arc' ? geometry.arcs.byteLength : 0
}

function batchBytes(batch: ChartProjectionBatch): number {
  const colors = batch.colors?.byteLength ?? 0
  if (batch.type === 'point') return batch.positions.byteLength + (batch.radii?.byteLength ?? 0) + colors
  if (batch.type === 'polyline') return batch.positions.byteLength + batch.offsets.byteLength + colors
    + (batch.draw === undefined ? 0 : batch.draw.segments.byteLength + batch.draw.endpoints.byteLength
      + (batch.draw.colors?.byteLength ?? 0) + (batch.draw.roles?.byteLength ?? 0))
  if (batch.type === 'rectangle') return batch.rectangles.byteLength + colors
  if (batch.type === 'cell') return batch.cells.byteLength + colors
  if (batch.type === 'polygon') return batch.positions.byteLength + batch.triangles.byteLength + colors
  return batch.arcs.byteLength + colors
}

function rgba(color: readonly number[]): string {
  return `rgba(${Math.round((color[0] as number) * 255)}, ${Math.round((color[1] as number) * 255)}, ${Math.round((color[2] as number) * 255)}, ${color[3]})`
}
