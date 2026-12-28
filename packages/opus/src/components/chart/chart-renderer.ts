import {
  chartEaseInOut,
  chartEaseOut,
  getChartFrameDatumID,
  getChartFrameDefinition,
  getChartFrameLayerID,
  type ChartFrame,
  type ChartFrameBatch,
  type ChartFramePlotLayout,
} from '@sectile/chart/frame'
import type { ChartCommand, ChartState } from '@sectile/chart/interaction'
import type { ChartPlotRect } from '@sectile/chart/layout'
import type { ChartMotion, createChartMotionPlanner } from '@sectile/chart/motion'
import type { ChartProjection } from '@sectile/chart/projection'
import type { ChartRootProps, ChartRootSlotProps } from '@sectile/vue/chart'
import { isMotionEnabled } from '../../styles/css-duration'
import { observeElementIntersection } from '../../utils/element-intersection'
import { observeReducedMotion, prefersReducedMotion } from '../../utils/reduced-motion'
import { chartMarkStyle, type ChartStylePresentation } from './chart.style'
import type { ChartMarkNames } from './chart-mark-names'
import type { ChartID } from './chart-data'
import { createChartFormats, type ChartFormats, type ChartFormatting } from './chart-format'
import { defaultTemporalFormatting } from '../temporal/temporal-display'
import { chartEmphasisBandPadding, createChartSeriesRecede,
  type ChartEmphasisBand, type ChartEmphasisGroup, type ChartEmphasisSource } from './chart-emphasis'
import { followChartBounds } from './chart.motion'
import { readChartPaintStyle, type ChartPaintStyle } from './chart-paint.style'
import { chartInspectedPointGrowth, outlineChartMark, type ChartGrid, type ChartGridOpacity, type ChartMarkEmphasis, type ChartMarkPainter,
  type ChartPaint, type ChartPainters, type ChartTickFormatter, type ChartTickTexts } from './chart-painter'

type ChartDOM = NonNullable<ChartRootProps['dom']>
type Renderer = Exclude<NonNullable<ChartDOM['renderer']>, string>
export const chartOverlayDefaults = { axes: 'renderer', grid: 'renderer', legend: 'renderer' } as const
type ViewPhase = Extract<ChartCommand, { type: 'view-phase' }>['phase']

function gridOpacity(layout: ChartFramePlotLayout | undefined, grid: ChartGrid): ChartGridOpacity {
  if (grid === 'auto') {
    const hasY = layout?.axes.some(({ axis }) => axis.orientation === 'y' && axis.scale !== 'categorical')
    return { x: hasY ? 0 : 1, y: hasY ? 1 : 0, categorical: 0 }
  }
  return { x: grid === 'both' || grid === 'x' ? 1 : 0, y: grid === 'both' || grid === 'y' ? 1 : 0, categorical: 1 }
}

/** Milliseconds the highlight band takes to fade fully in or out. */
const chartBandFadeTime = 140

/** A soft rounded highlight around the marks a tooltip describes, painted beneath them and inside the plot. */
function paintEmphasisBand(context: CanvasRenderingContext2D, clip: Path2D, band: ChartEmphasisBand, opacity: number,
  style: ChartPaintStyle) {
  const padding = chartEmphasisBandPadding
  context.save()
  context.clip(clip)
  context.globalAlpha = opacity
  context.fillStyle = style.band
  context.strokeStyle = style.bandEdge
  context.lineWidth = 1
  context.setLineDash([])
  context.beginPath()
  context.roundRect(band.x - padding + 0.5, band.y - padding + 0.5, band.width + padding * 2 - 1, band.height + padding * 2 - 1, padding)
  context.fill()
  context.stroke()
  context.restore()
}

/** A hairline across the plot through the group a shared tooltip describes, painted beneath the marks. */
function paintGroupGuide(context: CanvasRenderingContext2D, plot: ChartPlotRect, group: ChartEmphasisGroup, style: ChartPaintStyle) {
  const { position, horizontal } = group
  if (horizontal ? position < plot.y || position > plot.y + plot.height : position < plot.x || position > plot.x + plot.width) return
  context.save()
  context.strokeStyle = style.label
  context.globalAlpha = 0.45
  context.lineWidth = 1
  context.setLineDash([])
  context.beginPath()
  if (horizontal) {
    context.moveTo(plot.x, position)
    context.lineTo(plot.x + plot.width, position)
  } else {
    context.moveTo(position, plot.y)
    context.lineTo(position, plot.y + plot.height)
  }
  context.stroke()
  context.restore()
}

/** Points of the described group that no mark of the chart shows. */
function paintGroupMarkers({ context, frame, style }: ChartPaint, markers: NonNullable<ChartEmphasisGroup['markers']>) {
  context.save()
  context.setLineDash([])
  for (const { x, y, layerIndex } of markers) {
    const series = frame.definition?.layers[layerIndex]?.id ?? frame.layerRevisions?.[layerIndex]?.layerID
    context.fillStyle = style.ink(chartMarkStyle(style.options, 'area', series)?.fill, style.palette[layerIndex % style.palette.length]!)
    context.beginPath()
    context.arc(x, y, 3.3 + chartInspectedPointGrowth, 0, Math.PI * 2)
    context.fill()
    outlineChartMark(context, style, { defaultWidth: 2 })
  }
  context.restore()
}

/** Marks and axes move by the motion of the chart. The grid lines of an axis fade by themselves. */
interface ChartUpdateAnimation {
  kind: 'update'
  motion: ChartMotion | null
  grid: { from: ChartGridOpacity; to: ChartGridOpacity; start: number; end: number }
  end: number
}

interface ChartMarkAnimation {
  kind: 'marks'
  projection: ChartProjection
  frame: ChartFrame
  grid: ChartGridOpacity | undefined
  from: number
  to: 0 | 1
  start: number
  end: number
}

interface ChartViewportMotion {
  readonly enterDelay?: () => number | undefined
  readonly leave?: () => boolean
  readonly threshold?: () => number
}

function hasChartMarks(projection: ChartProjection) {
  return projection.batches.some(batch => batch.identityIndices.length > 0)
}

function chartPaintSeries(frame: ChartFrame) {
  const series: ChartID[] = []
  for (const batch of frame.batches) {
    if (batch.departing) continue
    const id = getChartFrameLayerID(frame, batch)
    if (id !== undefined && !series.includes(id)) series.push(id)
  }
  return series
}

function chartDatumSeries(frame: ChartFrame, id: ChartID | undefined) {
  if (id === undefined) return
  const index = frame.identities.indexOf(id)
  if (index < 0) return
  for (const batch of frame.batches) {
    if (!batch.departing && batch.identityIndices.includes(index)) return getChartFrameLayerID(frame, batch)
  }
  return undefined
}

/** What a renderer draws and where it reads what may change between two paints. */
export interface ChartRendererSource {
  readonly painters: ChartPainters
  readonly getCanvas: () => HTMLCanvasElement | null
  readonly getController: () => ChartRootSlotProps['controller'] | undefined
  readonly shouldAnimate: () => boolean
  /** Moves marks from one projection to the next. Without one they change at once. */
  readonly getMotionPlanner?: () => typeof createChartMotionPlanner | undefined
  readonly getGrid: () => ChartGrid
  readonly getTickFormatter: () => ChartTickFormatter | undefined
  readonly motion?: ChartViewportMotion
  readonly overlay?: NonNullable<ChartDOM['overlay']>
  readonly getStyles?: (() => ChartStylePresentation) | undefined
  readonly getSeriesIDs?: () => ChartFrame['layerIDs']
  readonly isPointerNavigating?: () => boolean
  readonly isHoverSuspended?: () => boolean
  readonly emphasis?: ChartEmphasisSource | undefined
  readonly getFormatting?: (() => ChartFormatting) | undefined
  readonly names?: ChartMarkNames | undefined
}

export function createUIChartRenderer({
  painters, getCanvas, getController, shouldAnimate, getMotionPlanner, getGrid, getTickFormatter, motion = {}, overlay = chartOverlayDefaults,
  getStyles, getSeriesIDs, isPointerNavigating = () => false, isHoverSuspended = () => false, emphasis,
  getFormatting = () => defaultTemporalFormatting, names,
}: ChartRendererSource): Renderer & { handleCommand(command: ChartCommand): void; refreshAppearance(): void; refreshEmphasis(): void; paintPending(): void } {
  let formats: ChartFormats | undefined
  const axisFormats = (): ChartFormats => {
    const { locale, timeZone } = getFormatting()
    if (formats?.locale !== locale || formats.timeZone !== timeZone) formats = createChartFormats({ locale, timeZone })
    return formats
  }
  let canvas: HTMLCanvasElement | null = null
  let context: CanvasRenderingContext2D | null = null
  let root: HTMLElement | null = null
  let stopObserving: (() => void) | undefined
  let observedThreshold: number | undefined
  let visible = true
  let inRange = true
  let needsPaint = false
  let style: ChartPaintStyle | undefined
  let paintFont: { requested: string; applied: string } | undefined
  let axisLayer: OffscreenCanvasRenderingContext2D | null | undefined
  let tickTexts: ChartTickTexts | undefined
  let drawCalls = 0
  let shown: ChartFrame | undefined
  let target: ChartProjection | undefined
  let targetDefinition: ChartFrame['definition']
  let shownGrid: ChartGridOpacity | undefined
  let targetGrid: ChartGridOpacity | undefined
  let lastView: ChartState['view'] | undefined
  let viewPhase: ViewPhase | undefined
  let frameId: number | undefined
  let delayId: number | undefined
  let animation: ChartMarkAnimation | ChartUpdateAnimation | undefined
  let stopMotionPreference: (() => void) | undefined
  let entered = false
  let markProgress = 0
  const recede = createChartSeriesRecede()
  let planMotion: ReturnType<typeof createChartMotionPlanner> | undefined
  let recedeFrame: number | undefined
  // The highlight band glides to the marks a tooltip describes and fades as it appears or leaves.
  let band: ChartEmphasisBand | undefined
  let bandOpacity = 0
  let bandTime = 0
  let bandMoving = false

  function repaintShown() {
    // A running mark or update animation repaints on its next frame.
    if (!animation && visible && shown && shownGrid) paint(shown, shownGrid, markProgress)
  }

  function scheduleRecede() {
    const view = canvas?.ownerDocument.defaultView
    if (!view || recedeFrame !== undefined) return
    const step = () => {
      recedeFrame = undefined
      repaintShown()
      // The repaint may already have scheduled the next frame for a moving band.
      // A running mark animation repaints the band itself, and a hidden chart waits for its next paint.
      if (recedeFrame === undefined && (recede.running(view.performance.now()) || (bandMoving && visible && !animation))) {
        recedeFrame = view.requestAnimationFrame(step)
      }
    }
    recedeFrame = view.requestAnimationFrame(step)
  }

  function advanceBand(target: ChartEmphasisBand | undefined, now: number) {
    const elapsed = Math.min(64, Math.max(0, now - bandTime))
    bandTime = now
    const reduced = !canvas || prefersReducedMotion(canvas.ownerDocument) || style?.motion === false
    let settled = true
    if (target) {
      if (!band || bandOpacity <= 0 || reduced) band = target
      else ({ bounds: band, settled } = followChartBounds(band, target, elapsed))
    }
    const goal = target ? 1 : 0
    bandOpacity = reduced ? goal : goal > bandOpacity
      ? Math.min(1, bandOpacity + elapsed / chartBandFadeTime) : Math.max(0, bandOpacity - elapsed / chartBandFadeTime)
    if (bandOpacity <= 0) band = undefined
    bandMoving = !settled || bandOpacity !== goal
    if (bandMoving && !animation) scheduleRecede()
  }

  function refreshFocusEmphasis() {
    // Focus moves after focusout, so read the new active element once it settles.
    queueMicrotask(repaintShown)
  }

  function stopAnimation() {
    const view = canvas?.ownerDocument.defaultView
    animation = undefined
    stopMotionPreference?.()
    stopMotionPreference = undefined
    if (delayId !== undefined) view?.clearTimeout(delayId)
    if (frameId !== undefined) view?.cancelAnimationFrame(frameId)
    delayId = undefined
    frameId = undefined
  }

  function settle() {
    if (!animation && !needsPaint) return
    stopAnimation()
    if (target) paintFinal(target)
  }

  function settleEnter() {
    if (inRange && animation?.kind === 'marks' && animation.to === 1) settle()
  }

  function isChartTarget(node: EventTarget | null) {
    return node === root || (node instanceof HTMLElement && node.matches('[role="option"]')
      && node.closest('[data-scope="chart"][data-part="root"]') === root)
  }

  function settleForChartFocus(event: FocusEvent) {
    if (isChartTarget(event.target)) settleEnter()
  }

  function observeViewport() {
    const threshold = motion.threshold?.() ?? 0
    if (!canvas || threshold === observedThreshold) return
    stopObserving?.()
    observedThreshold = threshold
    stopObserving = observeElementIntersection(canvas, entries => {
      for (const entry of entries) {
        const nextVisible = entry.isIntersecting
        const nextInRange = nextVisible && entry.intersectionRatio >= threshold
        if (visible === nextVisible && inRange === nextInRange) continue
        visible = nextVisible
        inRange = nextInRange
        if (!visible) {
          needsPaint ||= animation !== undefined || motion.leave?.() === true
          if (motion.leave?.()) {
            entered = false
            markProgress = 0
          }
          stopAnimation()
          style = undefined
          axisLayer = undefined
        } else if (target && !paintMarkMotion(target) && needsPaint) {
          paintFinal(target)
        }
      }
    }, threshold > 0 ? { threshold: [0, threshold] } : undefined)
    if (!stopObserving) visible = inRange = true
  }

  function attach(element: HTMLCanvasElement | null) {
    stopAnimation()
    stopObserving?.()
    stopObserving = undefined
    observedThreshold = undefined
    root?.removeEventListener('focusin', settleForChartFocus, true)
    root?.removeEventListener('focusin', refreshFocusEmphasis)
    root?.removeEventListener('focusout', refreshFocusEmphasis)
    if (recedeFrame !== undefined) canvas?.ownerDocument.defaultView?.cancelAnimationFrame(recedeFrame)
    recedeFrame = undefined
    canvas = element
    root = canvas?.closest<HTMLElement>('[data-opus-chart-themed]') ?? null
    context = canvas?.getContext('2d') ?? null
    // Pointing at or pressing on the chart lets its entrance finish; pointer navigation paints
    // immediately on its own render. Keyboard focus still settles marks so the cursor ring lands on them.
    root?.addEventListener('focusin', settleForChartFocus, true)
    root?.addEventListener('focusin', refreshFocusEmphasis)
    root?.addEventListener('focusout', refreshFocusEmphasis)
    shown = undefined
    target = undefined
    targetDefinition = undefined
    shownGrid = undefined
    targetGrid = undefined
    lastView = undefined
    viewPhase = undefined
    style = undefined
    paintFont = undefined
    axisLayer = undefined
    needsPaint = false
    visible = inRange = false
    markProgress = 0
  }

  function paint(frame: ChartFrame, visibility = gridOpacity(frame.layout, getGrid()), progress = 1) {
    const { viewport, layout, batches, identities, radialGuides } = frame
    if (!canvas || !context) return
    needsPaint = false
    markProgress = progress
    canvas.toggleAttribute('data-opus-chart-marks-hidden', progress === 0 && !inRange)
    shown = frame
    shownGrid = visibility
    const controller = getController()
    const state = controller?.getSnapshot().state
    const selection = state?.selection
    const selected = selection?.type === 'points' && selection.ids.length ? new Set(selection.ids) : undefined
    const sharedTooltip = root?.hasAttribute('data-opus-chart-shared-tooltip') === true
    const group = sharedTooltip && !isHoverSuspended() ? emphasis?.group?.() : undefined
    const inspected = emphasis?.inspected?.()
    const active = isHoverSuspended() || sharedTooltip ? undefined
      : (inspected !== undefined ? inspected : state?.activeDatum) ?? undefined
    const cursor = state?.cursor ?? undefined
    const now = canvas.ownerDocument.defaultView?.performance.now() ?? 0
    const paintedSeries = chartPaintSeries(frame)
    const pointedSeries = emphasis?.series?.()
    // Other series recede for what a tooltip describes or the keyboard focuses, not for a bare pointer hover.
    const focusedDatum = sharedTooltip || isHoverSuspended() ? undefined
      : inspected ?? (root?.contains(root.ownerDocument.activeElement) ? cursor : undefined)
    const focusSeries = paintedSeries.length < 2 ? undefined
      : pointedSeries !== undefined && paintedSeries.includes(pointedSeries) ? pointedSeries
        : chartDatumSeries(frame, focusedDatum)
    if (recede.set(focusSeries, paintedSeries, now, !prefersReducedMotion(canvas.ownerDocument) && style?.motion !== false)) {
      emphasis?.onFocusChange?.(focusSeries)
      scheduleRecede()
    }
    const hasEmphasis = selected !== undefined || active !== undefined || cursor !== undefined || group !== undefined
    const emphasisFor = (id: ChartID | undefined): ChartMarkEmphasis => {
      if (id === undefined) return
      if (selected?.has(id)) return 'selected'
      if (id === active) return 'active'
      if (id === cursor) return 'hover'
      if (group?.ids.has(id)) return 'inspect'
      return undefined
    }
    root?.toggleAttribute('data-opus-chart-region', progress > 0 && !!selection && selection.type !== 'points')
    const appearance = style ??= readChartPaintStyle(canvas, frame, getStyles?.())
    const { palette, options } = appearance
    const { width, height } = viewport
    context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0)
    context.clearRect(0, 0, width, height)
    const plot = layout?.plot
    const plotClip = plot && new Path2D()
    if (plot) plotClip?.rect(plot.x, plot.y, plot.width, plot.height)
    if (overlay.grid === 'renderer') {
      for (const guide of painters.guides) guide.paintGrid(context, frame, { style: appearance, grid: getGrid(), opacity: visibility })
    }
    advanceBand(isHoverSuspended() ? undefined : emphasis?.band?.(), now)
    if (plotClip && band && progress > 0) paintEmphasisBand(context, plotClip, band, bandOpacity, appearance)
    if (plot && group?.guide && progress > 0) paintGroupGuide(context, plot, group, appearance)
    // Marks without their own reveal fade in, and lines and arcs sweep with a gentle start and finish.
    const fade = chartEaseOut(progress)
    const sweep = chartEaseInOut(progress)
    const swept = progress > 0 && progress < 1 ? new Path2D() : undefined
    swept?.rect(plot?.x ?? 0, plot?.y ?? 0, (plot?.width ?? width) * sweep, plot?.height ?? height)
    const painted: ChartPaint = { context, frame, style: appearance, plot, progress, fade, sweep, swept, group }

    drawCalls = 0
    for (const batch of progress > 0 ? batches : []) {
      const series = getChartFrameLayerID(frame, batch)
      const opacity = (batch.batchOpacity ?? 1) * (focusSeries === undefined ? 1 : recede.opacity(series, now))
      if (opacity <= 0) continue
      drawCalls++
      const layer = getChartFrameDefinition(frame, batch)?.layers[batch.layerIndex]
      const kind = layer?.kind === 'candlestick' ? 'candle' : batch.type
      const paintMarks = painters.marks[kind] as ChartMarkPainter | undefined
      if (!paintMarks) throw new TypeError(`This chart has no painter for its ${kind} marks.`)
      const color = palette[batch.layerIndex % palette.length]!
      const datumAt = (mark: number) => getChartFrameDatumID(frame, batch, mark)
      context.fillStyle = color
      context.save()
      if (plotClip && batch.type !== 'polyline') context.clip(plotClip)
      context.strokeStyle = color
      context.globalAlpha = opacity
      paintMarks(painted, {
        batch, layer, series, color, opacity, datumAt,
        focused: focusSeries !== undefined && series === focusSeries,
        highlight: hasEmphasis && !batch.departing ? mark => highlightOf(batch, mark) : undefined,
        datumStyle: options?.byID?.size ? mark => {
          const id = datumAt(mark)
          return id === undefined ? undefined : options.byID?.get(id)
        } : undefined,
      })
      context.restore()
    }
    function highlightOf(batch: ChartFrameBatch, mark: number) {
      return emphasisFor(identities[batch.identityIndices[mark]!])
        ?? (batch.type === 'polygon' && batch.otherIdentityIndices ? emphasisFor(identities[batch.otherIdentityIndices[mark]!]) : undefined)
    }
    if (group?.markers && progress > 0) paintGroupMarkers(painted, group.markers)
    const hasAxes = (layout || radialGuides) && overlay.axes === 'renderer'
    if (hasAxes || (names && progress > 0)) {
      // Measuring text on the display canvas can force document layout whenever
      // the chart DOM or adjacent content changes during a transition.
      if (axisLayer === undefined && (animation || names)) {
        const Offscreen = canvas.ownerDocument.defaultView?.OffscreenCanvas
        axisLayer = Offscreen ? new Offscreen(canvas.width, canvas.height).getContext('2d') : null
      }
      const axes = axisLayer ?? context
      if (axisLayer) {
        const layer = axisLayer.canvas
        if (layer.width !== canvas.width) layer.width = canvas.width
        if (layer.height !== canvas.height) layer.height = canvas.height
        axes.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0)
        axes.clearRect(0, 0, width, height)
        axes.direction = appearance.direction
      }
      // Setting a Canvas font can force layout. Keep it across paints and
      // restore it when resizing the bitmap has reset the context state.
      if (paintFont?.requested !== appearance.font || axes.font !== paintFont.applied) {
        axes.font = appearance.font
        paintFont = { requested: appearance.font, applied: axes.font }
      }
      if (hasAxes) {
        const look = {
          style: appearance, formats: axisFormats(), formatTick: getTickFormatter(), written: tickTexts,
          titled: canvas.parentElement?.classList.contains('opus-chart-plot__stage') === true,
        }
        for (const guide of painters.guides) tickTexts = guide.paintAxes(axes, frame, look) ?? tickTexts
      }
      if (progress > 0) names?.paint(axes, frame, { style: appearance, reveal: fade })
      if (axisLayer) context.drawImage(axisLayer.canvas, 0, 0, width, height)
    }
  }

  function alignFrame(projection: ChartProjection, definition = targetDefinition): ChartFrame {
    // Temporal ticks already sit on clock multiples, so they stay put while the domain moves.
    const frame = projection
    const layerIDs = getSeriesIDs?.()
    return definition || layerIDs
      ? {
        ...frame,
        ...(definition === undefined ? {} : { definition }),
        ...(layerIDs === undefined ? {} : { layerIDs }),
      }
      : frame
  }

  function hideMarks() {
    return !inRange && (motion.leave?.() === true || (!entered && motion.enterDelay?.() !== undefined))
  }

  function paintFinal(projection: ChartProjection) {
    const hidden = hideMarks()
    const hasMarks = !hidden && hasChartMarks(projection)
    entered = !hidden && (entered || hasMarks)
    paint(alignFrame(projection), undefined, hasMarks ? 1 : 0)
  }

  function progressAt(transition: ChartMarkAnimation, now: number) {
    const elapsed = delayId === undefined ? now - transition.start : 0
    const fraction = Math.min(1, Math.max(0, elapsed / (transition.end - transition.start)))
    // Progress stays linear in time; painting eases each mark from its own start.
    return transition.from + (transition.to - transition.from) * fraction
  }

  function paintMarkFrame(transition: ChartMarkAnimation, now: number) {
    const progress = progressAt(transition, now)
    if (progress > 0) entered = true
    paint(transition.frame, transition.grid, progress)
  }

  function paintMarkMotion(projection: ChartProjection, appearanceChanged = false) {
    const hidden = hideMarks()
    const previous = animation?.kind === 'marks' ? animation : undefined
    const enterDelay = motion.enterDelay?.()
    const leave = motion.leave?.() === true
    if (!hidden && !previous && (entered || (enterDelay === undefined && !leave))) return false

    const view = canvas?.ownerDocument.defaultView
    const enabled = hidden ? leave : enterDelay !== undefined
    if (!enabled || !canvas || !view || !hasChartMarks(projection) || prefersReducedMotion(canvas.ownerDocument)) {
      stopAnimation()
      paintFinal(projection)
      return true
    }
    const now = view.performance.now()
    const to = hidden ? 0 : 1
    if (previous?.to === to) {
      if (previous.projection !== projection || appearanceChanged) {
        previous.projection = projection
        previous.frame = alignFrame(projection)
        previous.grid = targetGrid
      }
      paintMarkFrame(previous, now)
      return true
    }
    const from = previous ? progressAt(previous, now) : markProgress
    const durationToken = to === 1 ? '--opus-chart-enter-duration' : '--opus-chart-leave-duration'
    const duration = (style ??= readChartPaintStyle(canvas, projection, getStyles?.())).duration[durationToken] * Math.abs(to - from)
    const current = animation?.kind === 'update' ? { frame: updateFrame(animation, now), grid: updateGrid(animation, now) } : previous
    stopAnimation()
    if (!Number.isFinite(duration) || duration <= 0) {
      paintFinal(projection)
      return true
    }
    const transition: ChartMarkAnimation = {
      kind: 'marks', projection, frame: current?.frame ?? alignFrame(projection), grid: current?.grid ?? targetGrid,
      from, to, start: now, end: now + duration,
    }
    animation = transition
    stopMotionPreference = observeReducedMotion(canvas.ownerDocument, reduced => { if (reduced) settle() })
    paintMarkFrame(transition, now)
    const delay = to === 1 && from === 0 ? enterDelay ?? 0 : 0
    if (delay === 0) frameId = view.requestAnimationFrame(drawAnimation)
    else {
      delayId = view.setTimeout(() => {
        delayId = undefined
        transition.start = view.performance.now()
        transition.end = transition.start + duration
        frameId = view.requestAnimationFrame(drawAnimation)
      }, delay)
    }
    return true
  }

  /** Reads the theme for the target of an update, once for each update that moves. */
  function updateDuration(token: '--opus-chart-category-duration' | '--opus-chart-update-duration') {
    return canvas && target ? (style ??= readChartPaintStyle(canvas, alignFrame(target), getStyles?.())).duration[token] : 0
  }

  function motionPlanner() {
    return planMotion ??= getMotionPlanner?.()?.({
      duration: kind => updateDuration(kind === 'categories' ? '--opus-chart-category-duration' : '--opus-chart-update-duration'),
    })
  }

  function updateFrame({ motion }: ChartUpdateAnimation, now: number) {
    return motion && now < motion.end ? motion.at(now) : alignFrame(target!)
  }

  function updateGrid({ grid: { from, to, start, end } }: ChartUpdateAnimation, now: number): ChartGridOpacity {
    const eased = end > start ? chartEaseOut(Math.min(1, Math.max(0, (now - start) / (end - start)))) : 1
    return {
      x: from.x + (to.x - from.x) * eased,
      y: from.y + (to.y - from.y) * eased,
      categorical: from.categorical + (to.categorical - from.categorical) * eased,
    }
  }

  function drawAnimation(now: number) {
    frameId = undefined
    if (!animation || !target) return
    const enabled = animation.kind === 'marks'
      ? (animation.to === 1 ? motion.enterDelay?.() !== undefined : motion.leave?.()) : shouldAnimate()
    if (now >= animation.end || prefersReducedMotion(canvas?.ownerDocument) || !enabled) {
      settle()
      return
    }
    if (animation.kind === 'marks') paintMarkFrame(animation, now)
    else paint(updateFrame(animation, now), updateGrid(animation, now))
    frameId = canvas?.ownerDocument.defaultView?.requestAnimationFrame(drawAnimation)
  }

  function render(projection: ChartProjection, appearanceChanged = false) {
    const element = getCanvas()
    if (element !== canvas) attach(element)
    if (!canvas || !context) return
    observeViewport()

    const previousTarget = target
    const previousDefinition = targetDefinition
    const previousGrid = targetGrid
    const nextGrid = gridOpacity(projection.layout, getGrid())
    const gridChanged = !targetGrid || targetGrid.x !== nextGrid.x || targetGrid.y !== nextGrid.y
      || targetGrid.categorical !== nextGrid.categorical
    targetGrid = nextGrid
    const controller = getController()
    const currentView = controller?.getSnapshot().state.view
    const viewChanged = lastView !== currentView
    const directViewChange = viewChanged && viewPhase !== undefined && viewPhase !== 'settled'
    const settledViewChange = viewChanged && viewPhase === 'settled'
    lastView = currentView
    viewPhase = undefined
    target = projection
    targetDefinition = controller?.getDefinition() ?? undefined
    if (!visible) {
      needsPaint = true
      return
    }
    if (appearanceChanged) style = undefined
    if (isPointerNavigating()) {
      stopAnimation()
      paintFinal(projection)
      return
    }
    if (paintMarkMotion(projection, appearanceChanged)) return
    const view = canvas.ownerDocument.defaultView
    if (shouldAnimate() && view && isMotionEnabled(canvas) && previousTarget && shown && shownGrid) {
      const now = view.performance.now()
      const running = animation?.kind === 'update' && now < animation.end ? animation : undefined
      // Sample what is on screen at the time of the update, including the time since the last paint.
      const grid = running ? updateGrid(running, now) : animation && previousGrid ? previousGrid : shownGrid
      const from = running || animation ? alignFrame(previousTarget, previousDefinition) : shown
      const kept = style
      style = undefined
      const motion = motionPlanner()?.(previousTarget, alignFrame(projection), {
        now,
        running: running?.motion ?? null,
        from,
        view: directViewChange ? 'moving' : settledViewChange ? 'settled' : undefined,
      }) ?? null
      const continues = motion !== null && motion === running?.motion
      if (continues) style = kept
      if (continues && !gridChanged) {
        if (appearanceChanged) paint(shown, shownGrid)
        return
      }
      const fade = running && !gridChanged && !motion ? running.grid : {
        from: grid,
        to: nextGrid,
        start: now,
        end: motion && !continues ? motion.end : gridChanged ? now + updateDuration('--opus-chart-update-duration') : now,
      }
      const end = Math.max(fade.end, motion?.end ?? now)
      if (end > now) {
        animation = { kind: 'update', motion, grid: fade, end }
        if (motion && !continues) names?.move(projection)
        // Marks that do not move show their change at once, while the grid still fades.
        if (!motion) paint(updateFrame(animation, now), updateGrid(animation, now))
        frameId ??= view.requestAnimationFrame(drawAnimation)
        return
      }
    }
    style = undefined
    stopAnimation()
    paintFinal(projection)
  }

  return {
    capabilities: { canvas2d: true, webgl2: false, asynchronousGPUTiming: false },
    getDiagnostics: () => ({ mode: 'canvas2d', uploadedBytes: 0, drawCalls, liveResources: context ? 1 : 0 }),
    handleCommand(command) {
      if (command.type === 'view-phase' && command.changed) viewPhase = command.phase
      // Keyboard navigation finishes the entrance so the focused mark is drawn where it settles.
      else if (command.type === 'focus-datum') settle()
    },
    refreshAppearance() {
      if (target) render(target, true)
    },
    refreshEmphasis: repaintShown,
    render(projection) {
      render(projection)
    },
    paintPending() {
      if (needsPaint || animation?.kind === 'marks') settle()
    },
    flush: settle,
    disconnect: () => attach(null),
  }
}
