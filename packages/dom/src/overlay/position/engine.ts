import {
  solveAnchoredLayout,
  type AnchoredLayout,
} from '@sectile/core/anchored-layout'
import { readAxisAlignedScale, readViewportRect as viewportRect } from '../../internal/viewport.js'
import { gestureParent as parentElement } from '../../interaction/gesture.js'
import {
  intersectRects,
  type Insets,
  type Rect,
  type RectAlign,
  type RectSide,
} from '@sectile/core/geometry'
import { acquireConcealment, type ConcealmentLease } from './concealment.js'
import { discoverReferenceClips, establishesFixedContainingBlock, initialStyle, measureAnchorVisibility,
  overflowPropagates, type AnchorVisibility, type ReferenceClip } from './anchor-measurement.js'

/** The one distance a popup opens from its anchor unless a caller names another. */
const defaultSideOffset = 8

export type PositionRoute = 'css-anchor' | 'javascript'
export type PositionStrategy = 'absolute' | 'fixed'
export type PositionTracking = 'events' | 'animation-frame'

export interface PositionEngineCapabilities {
  readonly anchorName: boolean
  readonly positionAnchor: boolean
  readonly positionArea: boolean
  readonly anchorGeometry: boolean
}

export interface PositionEngineOptions {
  readonly root: HTMLElement
  readonly reference: Element
  readonly anchorRect?: Rect | undefined
  readonly measureAnchorRect?: (() => Rect | undefined) | undefined
  readonly arrow?: HTMLElement | undefined
  readonly side?: RectSide | undefined
  readonly align?: RectAlign | undefined
  readonly sideOffset?: number | undefined
  readonly collisionPadding?: number | Partial<Insets> | undefined
  readonly collisionBoundary?: 'viewport' | Element | undefined
  readonly avoidCollisions?: boolean | undefined
  readonly flip?: boolean | undefined
  readonly shift?: boolean | undefined
  readonly arrowPadding?: number | undefined
  readonly strategy?: PositionStrategy | undefined
  readonly tracking?: PositionTracking | undefined
  readonly observeLayoutShift?: boolean
  readonly requiresLayoutObservables?: boolean
  readonly capabilities?: PositionEngineCapabilities
  readonly onLayout?: (layout: AnchoredLayout) => void
  /** Completion notification without requesting measured layout observables. */
  readonly onPositioned?: (() => void) | undefined
  /** Measures the anchor on each update and reports it. Without it, nothing is measured. */
  readonly onAnchorVisibility?: ((visibility: AnchorVisibility) => void) | undefined
}

export interface PositionEngineDiagnostics {
  readonly route: PositionRoute
  readonly discoveryRuns: number
  readonly discoveredAncestors: number
  readonly scheduledUpdates: number
  readonly coalescedUpdates: number
  readonly completedUpdates: number
  readonly staleUpdates: number
  readonly measurementReads: number
  readonly projectionWrites: number
  readonly candidateCount: number
  readonly sourceSubscriptions: number
  readonly resizeObservers: number
  readonly layoutObservers: number
  readonly pendingFrames: number
}

export interface PositionSourceRegistryDiagnostics {
  readonly physicalListeners: number
  readonly callbacks: number
  readonly dispatches: number
  readonly affectedDispatches: number
}

export interface PositionEngineConnection {
  readonly route: PositionRoute
  /** `shown` places the root at once instead of concealing it until the next frame. */
  connect(shown?: boolean): void
  update(): void
  /** Stop all tracking and return the cleanup for the last projected styles. */
  retire(): () => void
  disconnect(): void
  diagnostics(): PositionEngineDiagnostics
}

interface MutableDiagnostics {
  discoveryRuns: number
  discoveredAncestors: number
  scheduledUpdates: number
  coalescedUpdates: number
  completedUpdates: number
  staleUpdates: number
  measurementReads: number
  projectionWrites: number
  candidateCount: number
  sourceSubscriptions: number
  resizeObservers: number
  layoutObservers: number
  pendingFrames: number
}

interface SourceEntry {
  readonly callbacks: Set<() => void>
  readonly listener: EventListener
}

interface DiscoveredAncestors {
  /** The root paints in the top layer, so no ancestor clips, contains or scales it. */
  readonly topLayer: boolean
  readonly clipping: readonly Element[]
  readonly referenceClipping: readonly ReferenceClip[]
  readonly fixedBlock: Element | null
  readonly hasScaleBasis: boolean
  readonly sources: readonly Element[]
}

interface OwnedValue {
  readonly previous: string | null
  applied: string
}

interface ArrowMeasurement {
  readonly width: number
  readonly height: number
  /** How far the box that `left` and `top` of the arrow count from lies inside the outer edge of the popup, in its own pixels. */
  readonly insetLeft: number
  readonly insetTop: number
}

interface Measurement {
  readonly reference: Rect
  readonly floating: { readonly width: number; readonly height: number }
  readonly boundary: Rect
  readonly arrow: ArrowMeasurement | null
  readonly cornerRadius: number
  readonly offsetParent: {
    readonly rect: Rect
    readonly scrollLeft: number
    readonly scrollTop: number
    readonly clientLeft: number
    readonly clientTop: number
    readonly scaleX: number
    readonly scaleY: number
  } | null
  /** The anchor left the document or has no box, so the last projection is the only place left for the root. */
  readonly unplaceable: boolean
  /** Undefined when nothing asks for it. */
  readonly anchor: AnchorVisibility | undefined
}

const scrollSources = new WeakMap<EventTarget, SourceEntry>()
const resizeSources = new WeakMap<EventTarget, SourceEntry>()
const registry = { physicalListeners: 0, callbacks: 0, dispatches: 0, affectedDispatches: 0 }
let anchorSequence = 0

export function detectPositionEngineCapabilities(view: Window): PositionEngineCapabilities {
  const css = (view as Window & { readonly CSS?: { supports(property: string, value: string): boolean } }).CSS
  const supports = (property: string, value: string): boolean => typeof css?.supports === 'function' && css.supports(property, value)
  return Object.freeze({
    anchorName: supports('anchor-name', '--sectile-probe'),
    positionAnchor: supports('position-anchor', '--sectile-probe'),
    positionArea: supports('position-area', 'bottom') && supports('position-area', 'bottom span-right') && supports('position-area', 'right span-bottom'),
    anchorGeometry: supports('width', 'anchor-size(width)')
      && supports('height', 'anchor-size(height)')
      && supports('max-width', 'max(0px, calc(100% - 8px))')
      && supports('max-height', 'max(0px, calc(100% - 8px))')
      && supports('left', 'anchor(center)') && supports('top', 'anchor(center)')
      && supports('justify-self', 'unsafe left') && supports('justify-self', 'unsafe right')
      && supports('align-self', 'unsafe start') && supports('align-self', 'unsafe end')
      && supports('translate', '-50% 0%'),
  })
}

interface ResolvedPositionEngineOptions extends PositionEngineOptions {
  readonly flip: boolean
  readonly shift: boolean
}

function resolvePositionOptions(options: PositionEngineOptions): ResolvedPositionEngineOptions {
  return { ...options, flip: options.flip ?? options.avoidCollisions ?? true,
    shift: options.shift ?? options.avoidCollisions ?? true }
}

export function selectPositionRoute(options: PositionEngineOptions): PositionRoute {
  return selectResolvedPositionRoute(resolvePositionOptions(options))
}

function selectResolvedPositionRoute(options: ResolvedPositionEngineOptions): PositionRoute {
  if (options.anchorRect !== undefined || options.measureAnchorRect !== undefined) return 'javascript'
  const view = options.root.ownerDocument.defaultView
  if (view === null || options.reference.ownerDocument !== options.root.ownerDocument) return 'javascript'
  const capabilities = options.capabilities ?? detectPositionEngineCapabilities(view)
  const complete = capabilities.anchorName
    && capabilities.anchorGeometry
    && capabilities.positionAnchor
    && capabilities.positionArea
  const semantic = (options.collisionBoundary === undefined || options.collisionBoundary === 'viewport')
    && options.arrow === undefined
    // A shape of a drawing has no CSS box to stand at.
    && options.reference.namespaceURI === options.root.namespaceURI
    // Only the measured route can tell whether the anchor is in view.
    && !measuresAnchor(options)
    && !options.flip && !options.shift
    && options.tracking !== 'animation-frame'
    && options.requiresLayoutObservables !== true
    && options.onLayout === undefined
  return complete && semantic && viewportPositionArea(options, view) ? 'css-anchor' : 'javascript'
}

// Percentage size limits in a position area must describe the same viewport
// boundary as Core. A clipped or independently containing ancestor needs JS.
function viewportPositionArea(options: PositionEngineOptions, view: Window): boolean {
  const viewport = view.visualViewport
  if (viewport != null && (viewport.scale !== 1 || viewport.offsetLeft !== 0 || viewport.offsetTop !== 0)) return false
  if (inTopLayer(options.root)) return true
  const fixed = options.strategy === 'fixed'
  for (let current = parentElement(options.root); current !== null; current = parentElement(current)) {
    const style = view.getComputedStyle(current)
    if (clipsOrScrolls(style) || !initialContainingBlockStyle(style, fixed)
      || (style.writingMode && style.writingMode !== 'horizontal-tb')) return false
  }
  return true
}

function holdsFocus(root: HTMLElement): boolean {
  const focused = (root.getRootNode?.() as Document | ShadowRoot | undefined)?.activeElement
  return focused != null && root.contains(focused)
}

// A shown popover's containing block is the viewport (fixed) or the initial
// containing block (absolute), independent of every DOM ancestor.
function inTopLayer(root: Element): boolean {
  try {
    return root.matches(':popover-open')
  } catch {
    // Engines without the Popover API reject the selector and have no top layer.
    return false
  }
}

export function readPositionSourceRegistryDiagnostics(): PositionSourceRegistryDiagnostics {
  return Object.freeze({ ...registry })
}

export function createPositionEngine(
  options: PositionEngineOptions,
  releasePreviousProjection?: () => void,
  firstPositioned?: () => void,
  routeInvalidated?: () => void,
): PositionEngineConnection {
  assertOptions(options)
  const request = resolvePositionOptions(options)
  options = request
  if (options.anchorRect !== undefined) options = { ...options, anchorRect: snapshotPositionRect(options.anchorRect) }
  const route = selectResolvedPositionRoute(request)
  const view = options.root.ownerDocument.defaultView!
  const diagnostics: MutableDiagnostics = {
    discoveryRuns: 0,
    discoveredAncestors: 0,
    scheduledUpdates: 0,
    coalescedUpdates: 0,
    completedUpdates: 0,
    staleUpdates: 0,
    measurementReads: 0,
    projectionWrites: 0,
    candidateCount: 0,
    sourceSubscriptions: 0,
    resizeObservers: 0,
    layoutObservers: 0,
    pendingFrames: 0,
  }
  const ownedStyles = new Map<HTMLElement, Map<string, OwnedValue>>()
  const ownedData = new Map<HTMLElement, Map<string, OwnedValue>>()
  let concealment: ConcealmentLease | undefined
  const conceal = (active: boolean): void => {
    if (concealment === undefined && !active) return
    concealment ??= acquireConcealment(options.root)
    if (concealment.set(active)) diagnostics.projectionWrites += 1
  }
  const disposers: (() => void)[] = []
  const ancestorSubscriptions = new Map<EventTarget, () => void>()
  let clippingAncestors: readonly Element[] = Object.freeze([])
  const trackAnchor = measuresAnchor(options)
  let staleAncestors = false
  let placed = false
  let referenceClippingAncestors: readonly ReferenceClip[] = Object.freeze([])
  let fixedBlock: Element | null = null
  let hasScaleBasis = false
  let topLayer = false
  let resizeObserver: ResizeObserver | undefined
  let layoutObserver: IntersectionObserver | undefined
  let referencePaintObserver: MutationObserver | undefined
  let frame: number | ReturnType<typeof setTimeout> | undefined
  let frameKind: 'raf' | 'timeout' | undefined
  let connected = false
  let generation = 0
  let anchorName: string | undefined
  const notifyFirstPositioned = (notify: () => void): void => {
    firstPositioned = undefined
    const expectedGeneration = generation
    queueMicrotask(() => {
      if (connected && generation === expectedGeneration) notify()
    })
  }

  const releasePrevious = (): void => {
    const release = releasePreviousProjection
    releasePreviousProjection = undefined
    release?.()
  }

  const setJavaScriptPositioning = (): void => {
    writeStyle(ownedStyles, options.root, 'position', options.strategy ?? 'absolute', diagnostics)
    if (options.arrow !== undefined) writeStyle(ownedStyles, options.arrow, 'position', 'absolute', diagnostics)
  }

  const cancelFrame = (): void => {
    if (frame === undefined) return
    if (frameKind === 'raf') view.cancelAnimationFrame(frame as number)
    else clearTimeout(frame as ReturnType<typeof setTimeout>)
    frame = undefined
    frameKind = undefined
    diagnostics.pendingFrames = 0
  }

  const schedule = (): void => {
    if (!connected || route === 'css-anchor') return
    if (frame !== undefined) {
      diagnostics.coalescedUpdates += 1
      return
    }
    const expectedGeneration = generation
    diagnostics.scheduledUpdates += 1
    const run = (): void => {
      frame = undefined
      frameKind = undefined
      diagnostics.pendingFrames = 0
      if (!connected || generation !== expectedGeneration) {
        diagnostics.staleUpdates += 1
        return
      }
      // A listener of this update may throw; tracking goes on.
      try { updateJavaScript() }
      finally { if (connected && options.tracking === 'animation-frame') schedule() }
    }
    if (typeof view.requestAnimationFrame === 'function') {
      frameKind = 'raf'
      frame = view.requestAnimationFrame(run)
    } else {
      frameKind = 'timeout'
      frame = setTimeout(run, 0)
    }
    diagnostics.pendingFrames = 1
  }

  const updateJavaScript = (): void => {
    if (releasePreviousProjection !== undefined) {
      releasePrevious()
      setJavaScriptPositioning()
    }
    // Showing or hiding the root changes its containing block and clipping chain.
    if (staleAncestors) {
      discover()
      observeReferencePaint()
    } else if (inTopLayer(options.root) !== topLayer) discover()
    const measurement = measure(options, clippingAncestors, referenceClippingAncestors, fixedBlock, hasScaleBasis, topLayer, diagnostics)
    if (measurement === null) {
      conceal(true)
      return
    }
    // An anchor without a box would move the root to the corner of the page; it stays where it was.
    if (measurement.unplaceable && placed) {
      conceal(false)
      if (measurement.anchor !== undefined) writeData(ownedData, options.root, 'anchorHidden', 'true', diagnostics)
      report(measurement.anchor)
      return
    }
    const layout = solveAnchoredLayout({
      reference: measurement.reference,
      floating: measurement.floating,
      boundary: measurement.boundary,
      ...(options.side === undefined ? {} : { side: options.side }),
      ...(options.align === undefined ? {} : { align: options.align }),
      offset: options.sideOffset ?? defaultSideOffset,
      padding: options.collisionPadding ?? 8,
      flip: request.flip,
      shift: request.shift,
      arrow: measurement.arrow,
      arrowPadding: Math.max(options.arrowPadding ?? 8, measurement.cornerRadius),
    })
    diagnostics.candidateCount += layout.candidateCount
    projectJavaScript(options, layout, measurement, topLayer, ownedStyles, ownedData, diagnostics)
    conceal(false)
    placed ||= !measurement.unplaceable
    diagnostics.completedUpdates += 1
    if (firstPositioned !== undefined) notifyFirstPositioned(firstPositioned)
    options.onLayout?.(layout)
    options.onPositioned?.()
    report(measurement.anchor)
  }

  // Last in an update: the listener may close the popup and disconnect this engine.
  const report = (anchor: AnchorVisibility | undefined): void => {
    if (connected && anchor !== undefined) options.onAnchorVisibility?.(anchor)
  }

  const reconcileAncestors = (ancestors: DiscoveredAncestors): void => {
    const nextSources = new Set<EventTarget>(ancestors.sources)
    const added: Array<readonly [EventTarget, () => void]> = []
    try {
      for (const source of ancestors.sources) {
        if (!ancestorSubscriptions.has(source)) added.push([source, subscribeSource(source, 'scroll', schedule)])
      }
    } catch (error) {
      for (let index = added.length - 1; index >= 0; index -= 1) added[index]![1]()
      throw error
    }
    for (const [source, dispose] of ancestorSubscriptions) {
      if (nextSources.has(source)) continue
      dispose()
      ancestorSubscriptions.delete(source)
      diagnostics.sourceSubscriptions -= 1
    }
    for (const [source, dispose] of added) {
      ancestorSubscriptions.set(source, dispose)
      diagnostics.sourceSubscriptions += 1
    }
    clippingAncestors = ancestors.clipping
    referenceClippingAncestors = ancestors.referenceClipping
    fixedBlock = ancestors.fixedBlock
    hasScaleBasis = ancestors.hasScaleBasis
    topLayer = ancestors.topLayer
    diagnostics.discoveredAncestors = ancestors.sources.length
  }

  const observeReferencePaint = (): void => {
    if (referencePaintObserver === undefined) return
    referencePaintObserver.disconnect()
    for (let current: Element | null = options.reference; current !== null; current = parentElement(current)) {
      // Each ancestor also reports the removal or move of the child that holds the reference.
      referencePaintObserver.observe(current, { attributeFilter: ['class', 'style', 'hidden'], childList: current !== options.reference })
    }
  }

  const discover = (): void => {
    staleAncestors = false
    diagnostics.discoveryRuns += 1
    reconcileAncestors(discoverOverflowAncestors(options.reference, options.root, view, trackAnchor, inTopLayer(options.root)))
  }

  const connect = (placedBefore = false): void => {
    // A root that holds focus was on screen: a new connection took it over, and concealing it would drop the focus. With
    // a previous projection it stays where it is until the next frame.
    const shown = placedBefore || (releasePreviousProjection === undefined && holdsFocus(options.root))
    if (connected) return
    connected = true
    generation += 1
    // A layer host may show or hide the root as a popover after connection.
    // A CSS route chosen for a top-layer root no longer holds once the root
    // returns to its ancestors' containing block; the owner selects again.
    const toggled = route === 'css-anchor'
      ? (): void => {
          if (!connected || anchorName === undefined) return
          if (routeInvalidated !== undefined && !viewportPositionArea(options, view)) { routeInvalidated(); return }
          projectCSS(options, anchorName, ownedStyles, ownedData, diagnostics)
        }
      : schedule
    options.root.addEventListener('toggle', toggled)
    disposers.push(() => options.root.removeEventListener('toggle', toggled))
    if (route === 'css-anchor') {
      releasePrevious()
      anchorName = `--sectile-anchor-${++anchorSequence}`
      projectCSS(options, anchorName, ownedStyles, ownedData, diagnostics)
      diagnostics.completedUpdates += 1
      if (firstPositioned !== undefined) notifyFirstPositioned(firstPositioned)
      options.onPositioned?.()
      return
    }
    discover()
    disposers.push(subscribeSource(view, 'scroll', schedule))
    diagnostics.sourceSubscriptions += 1
    disposers.push(subscribeSource(view, 'resize', schedule))
    diagnostics.sourceSubscriptions += 1
    if (options.measureAnchorRect !== undefined) {
      disposers.push(subscribeSource(options.reference, 'scroll', schedule))
      diagnostics.sourceSubscriptions += 1
      for (const event of ['input', 'select', 'compositionend'] as const) {
        options.reference.addEventListener(event, schedule)
        disposers.push(() => options.reference.removeEventListener(event, schedule))
        diagnostics.sourceSubscriptions += 1
      }
    }
    const visualViewport = view.visualViewport
    if (visualViewport != null) {
      disposers.push(subscribeSource(visualViewport, 'scroll', schedule))
      disposers.push(subscribeSource(visualViewport, 'resize', schedule))
      diagnostics.sourceSubscriptions += 2
    }
    if (typeof view.ResizeObserver === 'function') {
      resizeObserver = new view.ResizeObserver(schedule)
      resizeObserver.observe(options.reference)
      resizeObserver.observe(options.root)
      if (options.collisionBoundary !== undefined && options.collisionBoundary !== 'viewport') resizeObserver.observe(options.collisionBoundary)
      diagnostics.resizeObservers = 1
    }
    if (options.observeLayoutShift !== false && typeof view.IntersectionObserver === 'function') {
      layoutObserver = new view.IntersectionObserver(schedule)
      layoutObserver.observe(options.reference)
      diagnostics.layoutObservers = 1
    }
    if (trackAnchor && options.tracking !== 'animation-frame' && typeof view.MutationObserver === 'function') {
      referencePaintObserver = new view.MutationObserver((records) => {
        // A sibling coming or going changes nothing about the reference.
        if (!connected || !records.some((record) => record.type !== 'childList'
          || Array.from(record.removedNodes).some((node) => node.contains(options.reference)))) return
        // Discovery waits for the frame, where a same-task reorder has already put the reference back.
        staleAncestors = true
        schedule()
      })
      observeReferencePaint()
      diagnostics.layoutObservers += 1
    }
    if (releasePreviousProjection === undefined) {
      setJavaScriptPositioning()
      if (!shown && options.root.style.left === '' && options.root.style.top === '') {
        conceal(true)
      }
    }
    if (shown) updateJavaScript()
    if (!shown || options.tracking === 'animation-frame') schedule()
  }

  const stopTracking = (): void => {
    if (!connected) return
    connected = false
    generation += 1
    cancelFrame()
    for (const dispose of [...ancestorSubscriptions.values()].reverse()) dispose()
    ancestorSubscriptions.clear()
    for (let index = disposers.length - 1; index >= 0; index -= 1) disposers[index]!()
    disposers.length = 0
    resizeObserver?.disconnect()
    resizeObserver = undefined
    layoutObserver?.disconnect()
    layoutObserver = undefined
    referencePaintObserver?.disconnect()
    referencePaintObserver = undefined
    diagnostics.sourceSubscriptions = 0
    diagnostics.resizeObservers = 0
    diagnostics.layoutObservers = 0
    clippingAncestors = Object.freeze([])
    referenceClippingAncestors = Object.freeze([])
    fixedBlock = null
    hasScaleBasis = false
    topLayer = false
    anchorName = undefined
  }

  const clearProjection = (): void => {
    restoreOwned(ownedStyles, false)
    restoreOwned(ownedData, true)
    concealment?.release()
    concealment = undefined
  }

  return Object.freeze({
    route,
    connect,
    update: (): void => {
      if (!connected) return
      if (route === 'css-anchor') {
        if (anchorName !== undefined) projectCSS(options, anchorName, ownedStyles, ownedData, diagnostics)
        options.onPositioned?.()
      } else {
        discover()
        observeReferencePaint()
        schedule()
      }
    },
    retire: (): (() => void) => {
      stopTracking()
      return clearProjection
    },
    disconnect: (): void => {
      stopTracking()
      clearProjection()
    },
    diagnostics: (): PositionEngineDiagnostics => Object.freeze({ route, ...diagnostics }),
  })
}

function assertOptions(options: PositionEngineOptions): void {
  if (options.root.ownerDocument.defaultView === null) throw new TypeError('Positioning requires an attached DOM document with a Window.')
  assertPositionOptions(options)
}

/** Own only the four coordinates, never caller object identity or extra fields. */
export function snapshotPositionRect(value: Rect | null | undefined): Rect | undefined {
  if (value == null) return undefined
  const { x, y, width, height } = value
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(width) || !Number.isFinite(height)
    || width < 0 || height < 0) throw new TypeError('Position anchorRect requires finite coordinates and non-negative finite dimensions.')
  return Object.freeze({ x, y, width, height })
}

export function assertPositionOptions(options: Omit<PositionEngineOptions, 'root' | 'reference' | 'anchorRect'>): void {
  for (const key of ['avoidCollisions', 'flip', 'shift'] as const) {
    if (options[key] !== undefined && typeof options[key] !== 'boolean') throw new TypeError(`Position ${key} must be boolean.`)
  }
  if (!Number.isFinite(options.sideOffset ?? defaultSideOffset)) throw new TypeError('Position sideOffset must be finite.')
  if (!Number.isFinite(options.arrowPadding ?? 8) || (options.arrowPadding ?? 8) < 0) throw new TypeError('Position arrowPadding must be a non-negative finite number.')
  assertPadding(options.collisionPadding)
  if (options.side !== undefined && options.side !== 'top' && options.side !== 'right' && options.side !== 'bottom' && options.side !== 'left') throw new TypeError('Position side is invalid.')
  if (options.align !== undefined && options.align !== 'start' && options.align !== 'center' && options.align !== 'end') throw new TypeError('Position alignment is invalid.')
  if (options.strategy !== undefined && options.strategy !== 'absolute' && options.strategy !== 'fixed') throw new TypeError('Position strategy is invalid.')
  if (options.tracking !== undefined && options.tracking !== 'events' && options.tracking !== 'animation-frame') throw new TypeError('Position tracking mode is invalid.')
}

function assertPadding(value: number | Partial<Insets> | undefined): void {
  if (value === undefined) return
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0) throw new TypeError('Position collisionPadding must be non-negative and finite.')
    return
  }
  for (const side of ['top', 'right', 'bottom', 'left'] as const) {
    const padding = value[side]
    if (padding !== undefined && (!Number.isFinite(padding) || padding < 0)) throw new TypeError('Position collisionPadding must be non-negative and finite.')
  }
}

function subscribeSource(target: EventTarget, type: 'scroll' | 'resize', callback: () => void): () => void {
  const owner = type === 'scroll' ? scrollSources : resizeSources
  let entry = owner.get(target)
  if (entry === undefined) {
    const callbacks = new Set<() => void>()
    const listener: EventListener = () => {
      registry.dispatches += 1
      registry.affectedDispatches += callbacks.size
      for (const notify of callbacks) notify()
    }
    entry = { callbacks, listener }
    owner.set(target, entry)
    target.addEventListener(type, listener, { passive: true })
    registry.physicalListeners += 1
  }
  entry.callbacks.add(callback)
  registry.callbacks += 1
  let active = true
  return (): void => {
    if (!active) return
    active = false
    const current = owner.get(target)
    if (current === undefined || !current.callbacks.delete(callback)) return
    registry.callbacks -= 1
    if (current.callbacks.size > 0) return
    target.removeEventListener(type, current.listener)
    owner.delete(target)
    registry.physicalListeners -= 1
  }
}

function discoverOverflowAncestors(reference: Element, root: Element, view: Window, trackAnchor: boolean,
  topLayer: boolean): DiscoveredAncestors {
  const clipping: Element[] = []
  const sources: Element[] = []
  const clippingSeen = new Set<Element>()
  const sourceSeen = new Set<Element>()
  let fixedBlock: Element | null = null
  let hasScaleBasis = false
  for (const [start, clipsRoot] of [[reference, false], [root, true]] as const) {
    // Reference ancestors still move the anchor; a top-layer root's own ancestors do not affect it.
    if (clipsRoot && topLayer) continue
    let current: Element | null = parentElement(start)
    while (current !== null) {
      const style = view.getComputedStyle(current)
      if (clipsRoot) {
        if (fixedBlock === null && establishesFixedContainingBlock(style)) fixedBlock = current
        hasScaleBasis ||= !initialStyle(style.transform, 'none') || !initialStyle(style.scale, 'none')
          || !initialStyle(style.zoom, '1') && !initialStyle(style.zoom, 'normal')
      }
      if (clipsOrScrolls(style)) {
        if (!sourceSeen.has(current)) {
          sourceSeen.add(current)
          sources.push(current)
        }
        // A scroll lock on the body, for one, is the viewport's and leaves a short body no smaller a boundary.
        if (clipsRoot && !clippingSeen.has(current) && !overflowPropagates(current, view)) {
          clippingSeen.add(current)
          clipping.push(current)
        }
      }
      current = parentElement(current)
    }
  }
  // What clips the anchor follows its containing blocks, unlike what moves it.
  return Object.freeze({ topLayer, clipping: Object.freeze(clipping),
    referenceClipping: trackAnchor ? discoverReferenceClips(reference, view) : Object.freeze([]),
    fixedBlock, hasScaleBasis, sources: Object.freeze(sources) })
}

function clipsOrScrolls(style: CSSStyleDeclaration): boolean {
  return overflowValue(style.overflow) || overflowValue(style.overflowX) || overflowValue(style.overflowY)
}

function overflowValue(value: string): boolean {
  return value === 'auto' || value === 'scroll' || value === 'overlay' || value === 'hidden' || value === 'clip'
}

// Initial ancestor styles preserve the viewport containing block. A plain BODY
// can also be the native absolute offsetParent sentinel without owning that block.
function initialContainingBlockStyle(style: CSSStyleDeclaration, allowPositioned = false): boolean {
  return (allowPositioned || initialStyle(style.position, 'static')) && initialStyle(style.transform, 'none')
    && initialStyle(style.translate, 'none') && initialStyle(style.rotate, 'none') && initialStyle(style.scale, 'none')
    && initialStyle(style.perspective, 'none') && initialStyle(style.filter, 'none') && initialStyle(style.backdropFilter, 'none')
    && initialStyle(style.contain, 'none') && initialStyle(style.willChange, 'auto')
    && initialStyle(style.contentVisibility, 'visible') && initialStyle(style.containerType, 'normal')
}

function measuresAnchor(options: PositionEngineOptions): boolean {
  return options.onAnchorVisibility !== undefined
}

function measure(options: PositionEngineOptions, ancestors: readonly Element[], referenceClips: readonly ReferenceClip[],
  fixedBlock: Element | null, hasScaleBasis: boolean, topLayer: boolean, diagnostics: MutableDiagnostics): Measurement | null {
  const view = options.root.ownerDocument.defaultView!
  const dynamic = options.measureAnchorRect
  const referenceRect = dynamic === undefined
    ? options.anchorRect ?? rect(options.reference.getBoundingClientRect())
    : snapshotPositionRect(dynamic())
  if (referenceRect === undefined) return null
  const floatingRect = rect(options.root.getBoundingClientRect())
  const collisionElement = options.collisionBoundary === 'viewport' ? undefined : options.collisionBoundary
  let boundary = collisionElement === undefined ? viewportRect(options.root.ownerDocument, view) : rect(collisionElement.getBoundingClientRect())
  diagnostics.measurementReads += options.anchorRect === undefined && dynamic === undefined ? 3 : 2
  for (const ancestor of ancestors) {
    const clipped = intersectRects(boundary, rect(ancestor.getBoundingClientRect()))
    diagnostics.measurementReads += 1
    boundary = clipped ?? Object.freeze({ x: boundary.x, y: boundary.y, width: 0, height: 0 })
  }
  let arrow: ArrowMeasurement | null = null
  let cornerRadius = 0
  if (options.arrow !== undefined) {
    const measured = options.arrow.getBoundingClientRect()
    diagnostics.measurementReads += 1
    arrow = Object.freeze({ width: measured.width, height: measured.height, ...arrowInset(options.arrow, options.root) })
    // An arrow over a rounded corner leaves the edge. The browser scales a radius down that two corners have no room for.
    const style = view.getComputedStyle(options.root)
    diagnostics.measurementReads += 1
    const radius = Math.max(0, ...[style.borderTopLeftRadius, style.borderTopRightRadius, style.borderBottomLeftRadius, style.borderBottomRightRadius]
      .map(value => Number.parseFloat(value) || 0))
    cornerRadius = Math.min(radius, Math.min(floatingRect.width, floatingRect.height) / 2)
  }
  let offsetParent: Measurement['offsetParent'] = null
  const fixed = options.strategy === 'fixed'
  const parent = topLayer ? null : fixed ? options.root.offsetParent ?? fixedBlock : options.root.offsetParent
  if (topLayer) {
    // Fixed resolves against the viewport; absolute against the scrolled initial containing block.
    if (!fixed) {
      offsetParent = Object.freeze({
        rect: Object.freeze({ x: -view.scrollX, y: -view.scrollY, width: 0, height: 0 }),
        scrollLeft: 0, scrollTop: 0, clientLeft: 0, clientTop: 0, scaleX: 1, scaleY: 1,
      })
    }
  } else if (!fixed || parent !== null) diagnostics.measurementReads += 1
  if (parent != null) {
    let initial = false
    if (parent === options.root.ownerDocument.body) {
      initial = initialContainingBlockStyle(view.getComputedStyle(parent), fixed)
      diagnostics.measurementReads += 1
    }
    if (initial && !fixed) {
      offsetParent = Object.freeze({
        rect: Object.freeze({ x: -view.scrollX, y: -view.scrollY, width: 0, height: 0 }),
        scrollLeft: 0, scrollTop: 0, clientLeft: 0, clientTop: 0, scaleX: 1, scaleY: 1,
      })
    } else if (!initial) {
      const scale = hasScaleBasis || fixed && fixedBlock === null ? readAxisAlignedScale(parent, view) : undefined
      diagnostics.measurementReads += scale?.styleReads ?? 0
      offsetParent = Object.freeze({
        rect: rect(parent.getBoundingClientRect()),
        scrollLeft: parent.scrollLeft, scrollTop: parent.scrollTop,
        clientLeft: parent.clientLeft, clientTop: parent.clientTop,
        scaleX: scale?.x ?? 1, scaleY: scale?.y ?? 1,
      })
      diagnostics.measurementReads += 1
    }
  }
  // A box that reads as all zero may be no box at all; ordinary updates add no read for this.
  const unplaceable = !options.reference.isConnected || options.anchorRect === undefined && dynamic === undefined
    && referenceRect.width === 0 && referenceRect.height === 0 && referenceRect.x === 0 && referenceRect.y === 0
    && options.reference.getClientRects().length === 0
  let anchor: AnchorVisibility | undefined
  if (measuresAnchor(options) && options.root.isConnected) {
    // A rectangle the caller gives places the root; visibility is that of the reference element.
    const measured = measureAnchorVisibility(options.reference, referenceClips,
      options.anchorRect === undefined && dynamic === undefined ? referenceRect : undefined)
    diagnostics.measurementReads += measured.reads
    anchor = measured.visibility
  }
  return Object.freeze({
    reference: referenceRect,
    floating: Object.freeze({ width: floatingRect.width, height: floatingRect.height }),
    boundary,
    arrow,
    cornerRadius,
    offsetParent,
    unplaceable,
    anchor,
  })
}

/**
 * The solver measures from the outer edge of the popup, and `left` and `top` count from the inner edge of a border: the
 * one of the popup, or of a positioned element between the two that draws the panel.
 */
function arrowInset(arrow: HTMLElement, root: HTMLElement): Pick<ArrowMeasurement, 'insetLeft' | 'insetTop'> {
  let insetLeft = root.clientLeft || 0, insetTop = root.clientTop || 0
  for (let block = arrow.offsetParent as HTMLElement | null; block && block !== root && root.contains(block); block = block.offsetParent as HTMLElement | null) {
    insetLeft += block.offsetLeft + block.clientLeft
    insetTop += block.offsetTop + block.clientTop
  }
  return { insetLeft, insetTop }
}

function rect(value: DOMRectReadOnly): Rect {
  return Object.freeze({ x: value.left, y: value.top, width: Math.max(0, value.width), height: Math.max(0, value.height) })
}

function projectJavaScript(
  options: PositionEngineOptions,
  layout: AnchoredLayout,
  measurement: Measurement,
  topLayer: boolean,
  styles: Map<HTMLElement, Map<string, OwnedValue>>,
  data: Map<HTMLElement, Map<string, OwnedValue>>,
  diagnostics: MutableDiagnostics,
): void {
  let x = layout.rect.x
  let y = layout.rect.y
  const scaleX = measurement.offsetParent?.scaleX ?? 1
  const scaleY = measurement.offsetParent?.scaleY ?? 1
  if (measurement.offsetParent !== null) {
    x = (x - measurement.offsetParent.rect.x) / scaleX + measurement.offsetParent.scrollLeft - measurement.offsetParent.clientLeft
    y = (y - measurement.offsetParent.rect.y) / scaleY + measurement.offsetParent.scrollTop - measurement.offsetParent.clientTop
  }
  writeStyle(styles, options.root, 'position', options.strategy ?? 'absolute', diagnostics)
  writeStyle(styles, options.root, 'left', `${x}px`, diagnostics)
  writeStyle(styles, options.root, 'top', `${y}px`, diagnostics)
  projectTopLayerInsets(styles, options.root, topLayer, javaScriptTopLayerInsets, diagnostics)
  writeStyle(styles, options.root, '--sectile-position-available-width', `${layout.availableSize.width / scaleX}px`, diagnostics)
  writeStyle(styles, options.root, '--sectile-position-available-height', `${layout.availableSize.height / scaleY}px`, diagnostics)
  writeStyle(styles, options.root, '--sectile-position-anchor-width', `${measurement.reference.width / scaleX}px`, diagnostics)
  writeStyle(styles, options.root, '--sectile-position-anchor-height', `${measurement.reference.height / scaleY}px`, diagnostics)
  writeData(data, options.root, 'positionRoute', 'javascript', diagnostics)
  writeData(data, options.root, 'side', layout.side, diagnostics)
  writeData(data, options.root, 'align', layout.align, diagnostics)
  // Reports the anchor, and is absent when nothing measures it.
  if (measurement.anchor !== undefined) writeData(data, options.root, 'anchorHidden', String(measurement.anchor !== 'visible'), diagnostics)
  if (options.arrow !== undefined) {
    writeStyle(styles, options.arrow, 'position', 'absolute', diagnostics)
    writeData(data, options.arrow, 'side', layout.side, diagnostics)
    const { insetLeft = 0, insetTop = 0 } = measurement.arrow ?? {}
    writeStyle(styles, options.arrow, 'left', layout.arrow === null ? '' : `${layout.arrow.x / scaleX - insetLeft}px`, diagnostics)
    writeStyle(styles, options.arrow, 'top', layout.arrow === null ? '' : `${layout.arrow.y / scaleY - insetTop}px`, diagnostics)
    writeData(data, options.arrow, 'centerOffset', String(layout.arrow?.centerOffset ?? 0), diagnostics)
    // The arrow stops at the end of the straight edge; past the anchor it no longer points at anything.
    const span = layout.side === 'top' || layout.side === 'bottom' ? measurement.reference.width : measurement.reference.height
    writeData(data, options.arrow, 'offAnchor', String(Math.abs(layout.arrow?.centerOffset ?? 0) > span / 2), diagnostics)
  }
}

function projectCSS(
  options: PositionEngineOptions,
  anchorName: string,
  styles: Map<HTMLElement, Map<string, OwnedValue>>,
  data: Map<HTMLElement, Map<string, OwnedValue>>,
  diagnostics: MutableDiagnostics,
): void {
  const side = options.side ?? 'bottom'
  const align = options.align ?? 'center'
  const topLayer = inTopLayer(options.root)
  writeStyle(styles, options.reference as HTMLElement, 'anchor-name', anchorName, diagnostics)
  writeStyle(styles, options.root, 'position-anchor', anchorName, diagnostics)
  // In the top layer both strategies place the root against the anchor alone.
  // WebKit applies anchor scroll compensation to an absolute top-layer root in
  // addition to the document scroll, so the CSS route uses the viewport there.
  writeStyle(styles, options.root, 'position', topLayer ? 'fixed' : options.strategy ?? 'absolute', diagnostics)
  const vertical = side === 'top' || side === 'bottom'
  // The area reaches from the aligned edge to the far side, so a percentage of it is the room that is left there. A
  // centred root has the whole width or height as its area: CSS cannot tell the distance to the nearer side.
  const span = align === 'center' ? '' : ` span-${vertical ? align === 'start' ? 'right' : 'left' : align === 'start' ? 'bottom' : 'top'}`
  writeStyle(styles, options.root, 'position-area', `${side}${span}`, diagnostics)
  // Disable the browser's implicit overflow alignment: shift=false owns this.
  writeStyle(styles, options.root, 'justify-self', side === 'left' || vertical && align === 'end' ? 'unsafe right' : 'unsafe left', diagnostics)
  writeStyle(styles, options.root, 'align-self', side === 'top' || !vertical && align === 'end' ? 'unsafe end' : 'unsafe start', diagnostics)
  for (const inset of ['top', 'right', 'bottom', 'left'] as const) writeStyle(styles, options.root, inset, 'auto', diagnostics)
  writeStyle(styles, options.root, side === 'top' ? 'bottom' : side === 'bottom' ? 'top' : side === 'left' ? 'right' : 'left', '0px', diagnostics)
  if (align === 'center') writeStyle(styles, options.root, vertical ? 'left' : 'top', 'anchor(center)', diagnostics)
  else writeStyle(styles, options.root, vertical ? align === 'start' ? 'left' : 'right' : align === 'start' ? 'top' : 'bottom', '0px', diagnostics)
  writeStyle(styles, options.root, 'translate', align !== 'center' ? '0% 0%' : vertical ? '-50% 0%' : '0% -50%', diagnostics)
  writeStyle(styles, options.root, 'position-try-fallbacks', '', diagnostics)
  // This route measures nothing, so the browser's own hiding of an out-of-view anchor is turned off.
  writeStyle(styles, options.root, 'position-visibility', 'always', diagnostics)
  // Zeroed margins precede the side margin so the offset wins.
  projectTopLayerInsets(styles, options.root, topLayer, cssTopLayerInsets, diagnostics)
  writeStyle(styles, options.root, sideMargin(side), `${options.sideOffset ?? defaultSideOffset}px`, diagnostics)
  writeStyle(styles, options.root, '--sectile-position-anchor-width', 'anchor-size(width)', diagnostics)
  writeStyle(styles, options.root, '--sectile-position-anchor-height', 'anchor-size(height)', diagnostics)
  const padding = cssPadding(options.collisionPadding)
  const offset = options.sideOffset ?? defaultSideOffset
  // Percentages resolve against the selected position area. anchor() itself is
  // invalid in max-width/max-height, including when substituted through var().
  const availableWidth = `max(0px, calc(100% - ${side === 'left' ? padding.left + offset
    : side === 'right' ? padding.right + offset
      : (align === 'start' ? 0 : padding.left) + (align === 'end' ? 0 : padding.right)}px))`
  const availableHeight = `max(0px, calc(100% - ${side === 'top' ? padding.top + offset
    : side === 'bottom' ? padding.bottom + offset
      : (align === 'start' ? 0 : padding.top) + (align === 'end' ? 0 : padding.bottom)}px))`
  writeStyle(styles, options.root, '--sectile-position-available-width', availableWidth, diagnostics)
  writeStyle(styles, options.root, '--sectile-position-available-height', availableHeight, diagnostics)
  writeData(data, options.root, 'positionRoute', 'css-anchor', diagnostics)
  writeData(data, options.root, 'side', side, diagnostics)
  writeData(data, options.root, 'align', align, diagnostics)
}

// The UA [popover] rule sets `inset: 0` and `margin: auto`; a shown root must
// not inherit them. Outside the top layer these properties stay the caller's.
// Longhands keep each caller value individually restorable.
const topLayerMargins = Object.freeze([
  ['margin-top', '0px'], ['margin-right', '0px'], ['margin-bottom', '0px'], ['margin-left', '0px'],
] as const)
const javaScriptTopLayerInsets = Object.freeze([['right', 'auto'], ['bottom', 'auto'], ...topLayerMargins] as const)
const cssTopLayerInsets = topLayerMargins

function projectTopLayerInsets(
  styles: Map<HTMLElement, Map<string, OwnedValue>>,
  root: HTMLElement,
  topLayer: boolean,
  properties: readonly (readonly [string, string])[],
  diagnostics: MutableDiagnostics,
): void {
  if (topLayer) {
    for (const [property, value] of properties) writeStyle(styles, root, property, value, diagnostics)
    return
  }
  const owned = styles.get(root)
  if (owned === undefined) return
  for (const [property] of properties) {
    const value = owned.get(property)
    if (value === undefined) continue
    owned.delete(property)
    if (root.style.getPropertyValue(property) !== value.applied) continue
    if (value.previous === null || value.previous === '') root.style.removeProperty(property)
    else root.style.setProperty(property, value.previous)
  }
}

function cssPadding(value: number | Partial<Insets> | undefined): Insets {
  if (typeof value === 'number') {
    return Object.freeze({ top: value, right: value, bottom: value, left: value })
  }
  return Object.freeze({
    top: value?.top ?? 8,
    right: value?.right ?? 8,
    bottom: value?.bottom ?? 8,
    left: value?.left ?? 8,
  })
}

function sideMargin(side: RectSide): string {
  if (side === 'top') return 'margin-bottom'
  if (side === 'right') return 'margin-left'
  if (side === 'bottom') return 'margin-top'
  return 'margin-right'
}

function writeStyle(
  owners: Map<HTMLElement, Map<string, OwnedValue>>,
  element: HTMLElement,
  property: string,
  value: string,
  diagnostics: MutableDiagnostics,
): void {
  let properties = owners.get(element)
  if (properties === undefined) {
    properties = new Map()
    owners.set(element, properties)
  }
  let owned = properties.get(property)
  if (owned === undefined) {
    owned = { previous: element.style.getPropertyValue(property), applied: '' }
    properties.set(property, owned)
  }
  element.style.setProperty(property, value)
  owned.applied = element.style.getPropertyValue(property)
  diagnostics.projectionWrites += 1
}

function writeData(
  owners: Map<HTMLElement, Map<string, OwnedValue>>,
  element: HTMLElement,
  property: string,
  value: string,
  diagnostics: MutableDiagnostics,
): void {
  let properties = owners.get(element)
  if (properties === undefined) {
    properties = new Map()
    owners.set(element, properties)
  }
  let owned = properties.get(property)
  if (owned === undefined) {
    owned = { previous: element.dataset[property] ?? null, applied: value }
    properties.set(property, owned)
  } else owned.applied = value
  element.dataset[property] = value
  diagnostics.projectionWrites += 1
}

function restoreOwned(owners: Map<HTMLElement, Map<string, OwnedValue>>, dataset: boolean): void {
  for (const [element, properties] of owners) {
    for (const [property, owned] of properties) {
      const current = dataset ? element.dataset[property] ?? '' : element.style.getPropertyValue(property)
      if (current !== owned.applied) continue
      if (dataset) {
        if (owned.previous === null) delete element.dataset[property]
        else element.dataset[property] = owned.previous
      } else if (owned.previous === null || owned.previous === '') element.style.removeProperty(property)
      else element.style.setProperty(property, owned.previous)
    }
  }
  owners.clear()
}
