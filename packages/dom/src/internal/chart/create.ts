import type { Result, StableID } from '@sectile/core'
import { SectileResultError, unwrap } from '@sectile/core/result'
import type { ChartErrorCode } from '@sectile/chart/result'
import type {
  ChartRenderer,
  ChartRendererMode,
  ComposedDOMChartOptions,
  DOMChartFeature,
  DOMChartOptions,
  DOMChartOverlayOptions,
  DOMChartConnection,
  ChartRenderPolicy,
  NormalizedChartRenderPolicy,
} from './chart.contracts.js'
import { domChartAbilities, everyDOMChartFeature, tryReadDOMChartNavigation } from './chart-features.js'
import { DOMChart } from './chart.connection.js'
import { invalidRenderer } from './chart.result.js'

/** Connects a chart that can do everything in the page. */
export function createDOMChart<ID extends StableID>(options: DOMChartOptions<ID>): DOMChartConnection<ID> {
  return unwrap(tryCreateDOMChart(options))
}

export function tryCreateDOMChart<ID extends StableID>(options: DOMChartOptions<ID>): Result<DOMChartConnection<ID>, ChartErrorCode> {
  return connectChart(options, everyDOMChartFeature)
}

/** Connects a chart that can do in the page what its features say and nothing else, so a page carries the code of those features alone. */
export function composeDOMChart<ID extends StableID>(options: ComposedDOMChartOptions<ID>): DOMChartConnection<ID> {
  return unwrap(tryComposeDOMChart(options))
}

export function tryComposeDOMChart<ID extends StableID>(options: ComposedDOMChartOptions<ID>): Result<DOMChartConnection<ID>, ChartErrorCode> {
  return connectChart(options, options?.features)
}

function connectChart<ID extends StableID>(
  options: DOMChartOptions<ID>, features: readonly DOMChartFeature[],
): Result<DOMChartConnection<ID>, ChartErrorCode> {
  let renderer: ChartRenderer | undefined
  let ownsRenderer = false
  try {
    if (!isDOMChartOptionsShape(options)) return invalidRenderer('DOM Chart requires compatible root, canvas, and controller objects.')
    const abilities = domChartAbilities(features)
    if (abilities === null) return invalidRenderer('DOM Chart features must be an array of DOM Chart features.')
    const view = options.root.ownerDocument.defaultView
    if (view === null || typeof view !== 'object'
      || typeof view.requestAnimationFrame !== 'function'
      || typeof view.cancelAnimationFrame !== 'function'
      || typeof view.performance?.now !== 'function') {
      return invalidRenderer('DOM Chart requires a browser window with animation frame support.')
    }
    const policy = normalizeRenderPolicy(options.renderPolicy)
    if (!policy.ok) return policy
    const accessibilityLimit = options.accessibilityLimit ?? 1_000
    if (!Number.isSafeInteger(accessibilityLimit) || accessibilityLimit < 0 || accessibilityLimit > 10_000) {
      return invalidRenderer('DOM Chart accessibility limit must be a safe integer from zero through 10,000.')
    }
    const borrowedRenderer = options.renderer !== undefined && typeof options.renderer === 'object'
    if (borrowedRenderer && !isChartRenderer(options.renderer)) return invalidRenderer('Borrowed Chart renderer has an invalid method contract.')
    const navigation = tryReadDOMChartNavigation(abilities.navigation, options.navigation)
    if (!navigation.ok) return navigation
    const overlay = normalizeOverlay(options.overlay, abilities.Guides === null ? 'renderer' : 'dom')
    if (!overlay.ok) return overlay
    if (options.motion !== undefined && typeof options.motion !== 'function') return invalidRenderer('DOM Chart motion must be a motion planner.')
    if (!borrowedRenderer && abilities.createRenderer === null) {
      return invalidRenderer('A composed DOM Chart requires a renderer object or domChartRendererFeature.')
    }
    const rendererResult = borrowedRenderer || abilities.createRenderer === null
      ? { ok: true as const, value: options.renderer as ChartRenderer }
      : abilities.createRenderer(options.canvas, { mode: (options.renderer as ChartRendererMode | undefined) ?? 'auto',
        ...(options.renderStyle === undefined ? {} : { style: options.renderStyle }) })
    if (!rendererResult.ok) return rendererResult
    renderer = rendererResult.value
    ownsRenderer = !borrowedRenderer
    if (borrowedRenderer && options.renderStyle !== undefined) {
      const setter = renderer.setStyle
      if (typeof setter !== 'function') return invalidRenderer('Borrowed Chart renderer does not support the initial style.')
      const styled = setter.call(renderer, options.renderStyle)
      if (!styled.ok) return invalidRenderer(styled.error.message)
    }
    return { ok: true, value: new DOMChart(options, {
      renderer, ownsRenderer, accessibilityLimit, view, abilities, policy: policy.value, navigation: navigation.value, overlay: overlay.value,
    }) }
  } catch (error) {
    if (ownsRenderer && renderer !== undefined) {
      try { renderer.disconnect() }
      catch { /* Construction failure remains the primary error. */ }
    }
    if (error instanceof SectileResultError) {
      return {
        ok: false,
        error: {
          class: error.class,
          code: error.code as ChartErrorCode,
          message: error.message,
          ...(error.details === undefined ? {} : { details: error.details }),
        },
      }
    }
    return invalidRenderer('DOM Chart construction failed.')
  }
}

function normalizeOverlay(
  overlay: DOMChartOverlayOptions = {}, owner: 'dom' | 'renderer',
): Result<Required<DOMChartOverlayOptions>> {
  if (overlay === null || typeof overlay !== 'object') return invalidRenderer('DOM Chart overlay options must be an object.')
  const { axes = owner, grid = owner, legend = owner } = overlay
  if ([axes, grid, legend].some((value) => value !== 'dom' && value !== 'renderer')) {
    return invalidRenderer('DOM Chart overlay owners must be DOM or renderer.')
  }
  if (owner === 'renderer' && [axes, grid, legend].includes('dom')) {
    return invalidRenderer('Axes, a grid or a legend that DOM draws require domChartGuidesFeature.')
  }
  return { ok: true, value: { axes, grid, legend } }
}

function isDOMChartOptionsShape<ID extends StableID>(options: DOMChartOptions<ID>): boolean {
  if (options === null || typeof options !== 'object') return false
  const root = options.root
  const canvas = options.canvas
  const controller = options.controller
  if (root === null || typeof root !== 'object' || canvas === null || typeof canvas !== 'object'
    || controller === null || typeof controller !== 'object') return false
  const document = root.ownerDocument
  return document !== null && typeof document === 'object'
    && typeof document.createElement === 'function'
    && typeof document.createElementNS === 'function'
    && typeof document.createDocumentFragment === 'function'
    && ['setAttribute', 'removeAttribute', 'getAttribute', 'hasAttribute', 'append', 'addEventListener', 'removeEventListener', 'getBoundingClientRect']
      .every((method) => typeof (root as unknown as Record<string, unknown>)[method] === 'function')
    && ['setAttribute', 'removeAttribute', 'getAttribute', 'hasAttribute', 'addEventListener', 'removeEventListener', 'getBoundingClientRect']
      .every((method) => typeof (canvas as unknown as Record<string, unknown>)[method] === 'function')
    && ['getSnapshot', 'getModel', 'project', 'dispatch', 'subscribeCommands']
      .every((method) => typeof (controller as unknown as Record<string, unknown>)[method] === 'function')
}

function isChartRenderer(renderer: unknown): renderer is ChartRenderer {
  if (renderer === null || typeof renderer !== 'object') return false
  const candidate = renderer as Record<string, unknown>
  return candidate['capabilities'] !== null && typeof candidate['capabilities'] === 'object'
    && ['render', 'getDiagnostics', 'flush', 'disconnect'].every((method) => typeof candidate[method] === 'function')
}

function normalizeRenderPolicy(policy: ChartRenderPolicy = { type: 'fixed' }): Result<NormalizedChartRenderPolicy> {
  if (policy === null || typeof policy !== 'object') return invalidRenderer('Chart render policy must be an object.')
  if (policy.type === 'fixed') {
    const scale = policy.renderScale ?? 1
    if (!validRenderScale(scale) || !validRepresentativeMaximum(policy.maximumRepresentatives)) return invalidRenderer('Fixed Chart render policy is invalid.')
    return { ok: true, value: Object.freeze({
      type: 'fixed', minimumRenderScale: scale, maximumRenderScale: scale,
      frameBudgetMs: Number.POSITIVE_INFINITY, maximumRepresentatives: policy.maximumRepresentatives,
    }) }
  }
  if (policy.type !== 'adaptive' || !validRenderScale(policy.minimumRenderScale)
    || !validRenderScale(policy.maximumRenderScale) || policy.minimumRenderScale > policy.maximumRenderScale
    || !Number.isFinite(policy.frameBudgetMs) || policy.frameBudgetMs <= 0
    || !validRepresentativeMaximum(policy.maximumRepresentatives)) return invalidRenderer('Adaptive Chart render policy is invalid.')
  return { ok: true, value: Object.freeze({
    type: 'adaptive',
    minimumRenderScale: policy.minimumRenderScale,
    maximumRenderScale: policy.maximumRenderScale,
    frameBudgetMs: policy.frameBudgetMs,
    maximumRepresentatives: policy.maximumRepresentatives,
  }) }
}

function validRenderScale(value: number): boolean { return Number.isFinite(value) && value > 0 && value <= 4 }

function validRepresentativeMaximum(value: number | undefined): boolean {
  return value === undefined || (Number.isSafeInteger(value) && value >= 0 && value <= 1_000_000)
}
