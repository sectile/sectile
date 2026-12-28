import {
  composeDOMChart,
  createChartRenderer,
  createDOMChart,
  domChartGuidesFeature,
  domChartNavigationFeature,
  domChartRendererFeature,
  normalizeDOMChartNavigation,
  tryComposeDOMChart,
  tryCreateDOMChart,
  tryNormalizeDOMChartNavigation,
} from '@sectile/dom/chart'
import { chartLineFeature } from '@sectile/chart/features'
import { createChartMotionPlanner } from '@sectile/chart/motion'
import type { ChartError, ChartErrorCode } from '@sectile/chart/result'
import type { ChartRenderer, DOMChartConnection, DOMChartNavigation, DOMChartOptions, DOMChartOverlayOptions, DOMChartPointerNavigation } from '@sectile/dom/chart'

declare const options: DOMChartOptions<1 | '1'>
declare const connection: DOMChartConnection<1 | '1'>
declare const projectionError: ChartError

options.controller.dispatch({ type: 'set-cursor', id: 1 })
options.controller.dispatch({ type: 'set-cursor', id: '1' })
connection.controller.dispatch({ type: 'set-active', id: 1 })
options.onProjectionError?.(projectionError)
createDOMChart(options).refresh()
const created = tryCreateDOMChart(options)
if (!created.ok) created.error.code satisfies ChartErrorCode
const navigation: DOMChartNavigation<1 | '1'> = {
  axes: [1, '1'], drag: 'zoom-region', wheel: 'zoom', wheelModifier: 'control', pinch: true, keyboard: true,
  controlAlternative: 'external',
}
normalizeDOMChartNavigation(navigation)
tryNormalizeDOMChartNavigation(navigation)
connection.setNavigation(navigation)
connection.getPointerNavigation() satisfies DOMChartPointerNavigation<1 | '1'> | null
options.onPointerNavigationChange?.({ mode: 'pinch', axes: [1, '1'] })
const overlay: DOMChartOverlayOptions = { axes: 'renderer', grid: 'dom', legend: 'renderer' }
createDOMChart({ ...options, overlay })
// @ts-expect-error Overlay owners are DOM or the renderer.
createDOMChart({ ...options, overlay: { axes: 'external' } })
const motion = createChartMotionPlanner({ duration: kind => kind === 'categories' ? 320 : 220 })
createDOMChart({ ...options, motion })
// @ts-expect-error A motion is a planner, not a duration.
createDOMChart({ ...options, motion: 220 })
const renderer: ChartRenderer = {
  ...createChartRenderer(options.canvas),
  render(frame) {
    frame.progress satisfies number | undefined
    for (const batch of frame.batches) batch.batchOpacity satisfies number | undefined
  },
}
createDOMChart({ ...options, renderer })
composeDOMChart({ ...options, features: [domChartRendererFeature, domChartGuidesFeature] }).refresh()
const composed = tryComposeDOMChart({ ...options, renderer, features: [] })
if (!composed.ok) composed.error.code satisfies ChartErrorCode
connection.setNavigation(navigation, { features: [domChartNavigationFeature] })
// @ts-expect-error A composed chart names what it can do.
composeDOMChart(options)
// @ts-expect-error A feature is one that the package gives.
composeDOMChart({ ...options, features: [{ createRenderer: null }] })
// @ts-expect-error A chart feature belongs to the controller, not to the page.
composeDOMChart({ ...options, features: [chartLineFeature] })
const changed = connection.setRenderStyle({ color: [0.1, 0.2, 0.3, 1], pointRadius: 3, lineWidth: 2 })
if (changed.ok) changed.value satisfies boolean
// @ts-expect-error RGBA paint requires four channels.
connection.setRenderStyle({ color: [0, 0, 0] })
