import type { Result, StableID } from '@sectile/core'
import type { ChartController } from '@sectile/chart/controller'
import type { ChartFrame } from '@sectile/chart/frame'
import type { ChartCommand } from '@sectile/chart/interaction'
import type { ChartMotionPlanner } from '@sectile/chart/motion'
import type { ChartProjection, ChartProjectionBatch, ChartViewport } from '@sectile/chart/projection'
import type { ChartError } from '@sectile/chart/result'

export type ChartRendererMode = 'auto' | 'webgl2' | 'canvas2d'

export type DOMChartDragMode = 'none' | 'pan' | 'zoom-region' | 'select'

export interface DOMChartPointerNavigation<ID extends StableID = StableID> {
  readonly mode: Exclude<DOMChartDragMode, 'none'> | 'pinch'
  readonly axes: readonly ID[]
  /**
   * Pending rectangle of a `select` or `zoom-region` drag in viewport coordinates, clamped to the
   * plot. It spans the whole plot along an orientation without a dragged axis, and is republished as the pointer moves.
   */
  readonly region?: DOMChartPointerRegion
}

export interface DOMChartPointerRegion {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

export type DOMChartWheelMode = 'native' | 'pan' | 'zoom'

export type DOMChartWheelModifier = 'none' | 'control' | 'meta' | 'alt' | 'shift'

export interface DOMChartNavigation<ID extends StableID = StableID> {
  readonly axes?: readonly ID[]
  readonly drag?: DOMChartDragMode
  readonly wheel?: DOMChartWheelMode
  readonly wheelModifier?: DOMChartWheelModifier
  readonly pinch?: boolean
  readonly keyboard?: boolean
  readonly controlAlternative?: 'built-in' | 'external'
}

export interface NormalizedDOMChartNavigation<ID extends StableID = StableID> {
  readonly axes: readonly ID[] | undefined
  readonly drag: DOMChartDragMode
  readonly wheel: DOMChartWheelMode
  readonly wheelModifier: DOMChartWheelModifier
  readonly pinch: boolean
  readonly keyboard: boolean
  readonly controlAlternative: 'built-in' | 'external' | undefined
}

export interface ChartRendererCapabilities {
  readonly canvas2d: boolean
  readonly webgl2: boolean
  readonly asynchronousGPUTiming: boolean
}

export type ChartRenderPolicy =
  | { readonly type: 'fixed'; readonly renderScale?: number; readonly maximumRepresentatives?: number }
  | { readonly type: 'adaptive'; readonly minimumRenderScale: number; readonly maximumRenderScale: number; readonly frameBudgetMs: number; readonly maximumRepresentatives?: number }

export interface ChartRendererDiagnostics {
  readonly mode: Exclude<ChartRendererMode, 'auto'>
  readonly uploadedBytes: number
  readonly drawCalls: number
  readonly liveResources: number
  readonly fullUploads?: number
  readonly partialUploads?: number
  readonly reusedGeometryBuffers?: number
}

export type ChartRGBA = readonly [red: number, green: number, blue: number, alpha: number]

export interface ChartRenderStyle {
  readonly color?: ChartRGBA
  readonly pointRadius?: number
  readonly lineWidth?: number
}

export interface ChartRendererOptions {
  readonly mode?: ChartRendererMode
  readonly style?: ChartRenderStyle
}

export interface ChartRenderer {
  readonly capabilities: ChartRendererCapabilities
  /** Replaces fallback paint; datum colors remain authoritative. Does not draw. */
  setStyle?(style: ChartRenderStyle): Result<boolean>
  /**
   * Draws a projection, or a frame of a motion on its way to one. Such a frame has a `progress`, and its batches may
   * carry a `batchOpacity` and a `markOpacity` to draw with.
   */
  render(projection: ChartFrame, batches?: readonly ChartProjectionBatch[]): void
  getDiagnostics(): ChartRendererDiagnostics
  flush(): void
  disconnect(): void
}

export interface NormalizedChartRenderStyle {
  readonly color: ChartRGBA
  readonly pointRadius: number
  readonly lineWidth: number
}

export interface DOMChartOverlayOptions {
  readonly axes?: 'dom' | 'renderer'
  readonly grid?: 'dom' | 'renderer'
  readonly legend?: 'dom' | 'renderer'
}

export interface DOMChartOptions<ID extends StableID = StableID> {
  readonly root: HTMLElement
  readonly canvas: HTMLCanvasElement
  readonly controller: ChartController<ID>
  readonly renderer?: ChartRendererMode | ChartRenderer
  /** Initial fallback paint; borrowed renderers must support setStyle. */
  readonly renderStyle?: ChartRenderStyle
  readonly renderPolicy?: ChartRenderPolicy
  /** Visual layer ownership for this connection. Each layer defaults to DOM, or to the renderer in a composed chart without guides. */
  readonly overlay?: DOMChartOverlayOptions
  readonly accessibilityLimit?: number
  readonly accessibilityLabel?: string
  readonly getAccessibleDatumLabel?: (id: ID, index: number) => string
  /** Initial element ID describing the cursor datum. See `DOMChartConnection.setCursorDescription`. */
  readonly cursorDescription?: string
  readonly onCommand?: (command: ChartCommand<ID>) => void
  readonly onProjectionChange?: (projection: ChartProjection<ID>) => void
  readonly onProjectionError?: (error: ChartError) => void
  readonly onPointerNavigationChange?: (navigation: DOMChartPointerNavigation<ID> | null) => void
  readonly navigation?: DOMChartNavigation<ID>
  /**
   * Moves the marks and axes from one projection to the next, such as `createChartMotionPlanner({ duration: 240 })`.
   * Without it a change shows at once, as it does for a person who asks for reduced motion.
   */
  readonly motion?: ChartMotionPlanner
}

declare const domChartFeature: unique symbol

/** Something a chart can do in the page, such as following a drag. A page carries the code of the features it gives a chart and no other. */
export interface DOMChartFeature {
  readonly [domChartFeature]: true
}

export interface ComposedDOMChartOptions<ID extends StableID = StableID> extends DOMChartOptions<ID> {
  /** What the chart can do in the page. An option that needs another feature is refused. */
  readonly features: readonly DOMChartFeature[]
}

export interface DOMChartLifecycleDiagnostics {
  readonly listeners: number
  readonly observers: number
  readonly frames: number
  readonly timers: number
  readonly subscriptions: number
  readonly overlayNodes: number
}

export interface DOMChartConnection<ID extends StableID = StableID> {
  readonly controller: ChartController<ID>
  getViewport(): ChartViewport
  getProjection(): ChartProjection<ID> | null
  getPointerNavigation(): DOMChartPointerNavigation<ID> | null
  getRendererDiagnostics(): ChartRendererDiagnostics | null
  getLifecycleDiagnostics(): DOMChartLifecycleDiagnostics
  setAccessibilityLabel(label?: string): void
  /** Repaints the retained projection without querying or measuring. */
  setRenderStyle(style: ChartRenderStyle): Result<boolean>
  /** Changes how a person moves the view. A composed chart takes `domChartNavigationFeature` here when it starts without it. */
  setNavigation(navigation?: DOMChartNavigation<ID>, options?: { readonly features?: readonly DOMChartFeature[] }): Result<void>
  /**
   * Add an element ID, such as a tooltip showing the cursor datum, to the descriptions of the
   * chart root and the current datum option. The description follows the cursor; omit the ID to remove it.
   */
  setCursorDescription(elementID?: string): Result<void>
  refresh(): void
  /** Draws what is pending now. A motion on its way ends at its target. */
  flush(): void
  disconnect(): void
}

export interface NormalizedChartRenderPolicy {
  readonly type: 'fixed' | 'adaptive'
  readonly minimumRenderScale: number
  readonly maximumRenderScale: number
  readonly frameBudgetMs: number
  readonly maximumRepresentatives: number | undefined
}
