import type { Result } from '@sectile/core'
import { unwrap } from '@sectile/core/result'
import type { ChartRenderer, ChartRendererCapabilities, ChartRendererOptions } from '../chart.contracts.js'
import { invalidRenderer } from '../chart.result.js'
import { normalizeRenderStyle } from '../chart.style.js'
import { Canvas2DChartRenderer } from './canvas2d.js'
import { WebGL2ChartRenderer } from './webgl2.js'

export function detectChartRendererCapabilities(canvas: HTMLCanvasElement): ChartRendererCapabilities {
  const probe = canvas.ownerDocument.createElement('canvas')
  const webgl2 = probe.getContext('webgl2')
  return Object.freeze({
    canvas2d: true,
    webgl2: webgl2 !== null,
    asynchronousGPUTiming: webgl2?.getExtension('EXT_disjoint_timer_query_webgl2') !== null,
  })
}

export function createChartRenderer(canvas: HTMLCanvasElement, options: ChartRendererOptions = {}): ChartRenderer {
  return unwrap(tryCreateChartRenderer(canvas, options))
}

export function tryCreateChartRenderer(
  canvas: HTMLCanvasElement,
  options: ChartRendererOptions = {},
): Result<ChartRenderer> {
  try {
    if (canvas === null || typeof canvas !== 'object' || typeof canvas.getContext !== 'function') return invalidRenderer('Chart renderer requires a canvas.')
    if (options === null || typeof options !== 'object') return invalidRenderer('Chart renderer options must be an object.')
    const style = normalizeRenderStyle(options.style)
    if (!style.ok) return style
    const mode = options.mode ?? 'auto'
    if (mode !== 'auto' && mode !== 'webgl2' && mode !== 'canvas2d') return invalidRenderer('Chart renderer mode is invalid.')
    if (mode !== 'canvas2d') {
      const context = canvas.getContext('webgl2', { alpha: true, antialias: true, depth: false, preserveDrawingBuffer: false })
      if (context !== null) {
        try {
          return { ok: true, value: new WebGL2ChartRenderer(canvas, context, style.value) }
        } catch (error) {
          if (mode === 'webgl2') return invalidRenderer(error instanceof Error ? error.message : 'WebGL2 chart renderer initialization failed.')
        }
      }
      if (mode === 'webgl2') return invalidRenderer('WebGL2 is unavailable for the chart canvas.')
    }
    const context = canvas.getContext('2d')
    return context === null
      ? invalidRenderer('Canvas2D is unavailable for the chart canvas.')
      : { ok: true, value: new Canvas2DChartRenderer(context, style.value) }
  } catch {
    return invalidRenderer('Chart renderer construction failed.')
  }
}
