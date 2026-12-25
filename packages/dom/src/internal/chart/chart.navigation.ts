import type { Result, StableID } from '@sectile/core'
import type { ChartController } from '@sectile/chart/controller'
import { advanceChartCategoricalGesture, chartAxisView, type ChartCategoricalGestureRange, type ChartViewAction } from '@sectile/chart/view'
import type { ChartCategoricalViewWindow } from '@sectile/chart/contract'
import type { ChartAxisLayout } from '@sectile/chart/layout'
import type { ChartProjection } from '@sectile/chart/projection'
import type {
  DOMChartLifecycleDiagnostics,
  DOMChartNavigation,
  DOMChartPointerNavigation,
  DOMChartPointerRegion,
  NormalizedDOMChartNavigation,
} from './chart.contracts.js'
import { tryNormalizeDOMChartNavigation } from './navigation-options.js'
import { clientScale } from '../client-scale.js'

type ChartWindow = Window & typeof globalThis
type GestureMode = Exclude<NormalizedDOMChartNavigation['drag'], 'none'> | 'pinch'

interface PointerPosition {
  readonly x: number
  readonly y: number
}

interface ActiveGesture<ID extends StableID> {
  readonly mode: GestureMode
  readonly pointerIDs: readonly [number, number?]
  axes: readonly ChartAxisLayout<ID>[]
  readonly start: PointerPosition
  readonly categories: Map<ID, CategoricalIntent>
  consumed: boolean
  last: PointerPosition
  distance: number
}

interface CategoricalIntent {
  readonly base: ChartCategoricalViewWindow
  readonly accepted: ChartCategoricalViewWindow
  readonly minimumSpan: number | undefined
  readonly maximumSpan: number | undefined
  readonly range: ChartCategoricalGestureRange
  readonly proposed: ChartCategoricalViewWindow
}

const DRAG_THRESHOLD = 4

export class ChartNavigationAdapter<ID extends StableID> {
  readonly #root: HTMLElement
  readonly #canvas: HTMLCanvasElement
  readonly #controller: ChartController<ID>
  readonly #view: ChartWindow
  readonly #getProjection: () => ChartProjection<ID> | null
  readonly #onPointerNavigationChange: (value: DOMChartPointerNavigation<ID> | null) => void
  readonly #touchAction: string
  readonly #drag: string | null
  readonly #pointers = new Map<number, PointerPosition>()
  #navigation: NormalizedDOMChartNavigation<ID>
  #gesture: ActiveGesture<ID> | null = null
  #pointerNavigation: DOMChartPointerNavigation<ID> | null = null
  #wheelTimer = 0
  #listeners = 0
  #active = true
  // The surface keeps its touch action and drag mode until the active gesture ends.
  #pendingTouchAction: string | null = null
  #pendingDrag: string | null = null
  #suppressClick: readonly [number, number?] | null = null

  public constructor(
    root: HTMLElement,
    canvas: HTMLCanvasElement,
    controller: ChartController<ID>,
    view: ChartWindow,
    navigation: NormalizedDOMChartNavigation<ID>,
    getProjection: () => ChartProjection<ID> | null,
    onPointerNavigationChange: (value: DOMChartPointerNavigation<ID> | null) => void,
  ) {
    this.#root = root
    this.#canvas = canvas
    this.#controller = controller
    this.#view = view
    this.#navigation = navigation
    this.#getProjection = getProjection
    this.#onPointerNavigationChange = onPointerNavigationChange
    this.#touchAction = canvas.style.touchAction
    this.#drag = canvas.getAttribute('data-drag')
    this.#install()
  }

  public getPointerNavigation(): DOMChartPointerNavigation<ID> | null { return this.#pointerNavigation }
  public consumeClick(event: MouseEvent): boolean {
    if (event.detail === 0) return false
    const suppressed = this.#suppressClick
    if (suppressed === null) return false
    if ('pointerId' in event && typeof event.pointerId === 'number' && event.pointerId > 0 && !suppressed.includes(event.pointerId)) return false
    this.#suppressClick = null
    return true
  }

  public setNavigation(navigation: DOMChartNavigation<ID> | undefined): Result<void> {
    const normalized = tryNormalizeDOMChartNavigation(navigation)
    if (!normalized.ok) return normalized
    if (sameNavigation(this.#navigation, normalized.value)) return { ok: true, value: undefined }
    if (this.#gesture !== null && this.#refreshGestureAxes(this.#gesture)) return {
      ok: false,
      error: {
        class: 'transition-rejection',
        code: 'interaction-disabled',
        message: 'DOM Chart navigation cannot be reconfigured during an active pointer sequence.',
      },
    }
    this.#uninstall()
    this.#navigation = normalized.value
    this.#install()
    this.refreshCapabilities(this.#getProjection())
    return { ok: true, value: undefined }
  }

  public refreshCapabilities(projection: ChartProjection<ID> | null): void {
    if (!this.#active) return
    const axes = this.#axes(projection)
    if (this.#gesture !== null) this.#refreshGestureAxes(this.#gesture, axes)
    const next = touchAction(this.#navigation, axes) ?? this.#touchAction
    // Names the drag mode only while an axis can follow it, so a cursor never promises a gesture that does nothing.
    const drag = this.#navigation.drag === 'none' || axes.length === 0 ? this.#drag : this.#navigation.drag
    if (this.#gesture === null) this.#applySurface(next, drag)
    else {
      this.#pendingTouchAction = next
      this.#pendingDrag = drag
    }
  }

  public handleKeyDown(event: KeyboardEvent): boolean {
    if (!this.#active || !this.#navigation.keyboard) return false
    const axes = this.#axes(this.#getProjection())
    if (axes.length === 0) return false
    const available = this.#unownedAxes(axes)
    let changed = false
    let recognized = true
    if (event.key === '+' || event.key === '=') {
      changed = this.#zoomAxes(available, 1.25, undefined, 'settled')
    } else if (event.key === '-' || event.key === '_') {
      changed = this.#zoomAxes(available, 0.8, undefined, 'settled')
    } else if (event.key === '0') {
      changed = this.#dispatchAxes(available, (axis) => ({ type: 'reset-axis-view', axisID: axis.axis.id, phase: 'settled' }))
    } else if (event.shiftKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight'
      || event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      changed = this.#dispatchAxes(available.filter((axis) => event.key === 'ArrowLeft' || event.key === 'ArrowRight'
        ? axis.axis.orientation === 'x' : axis.axis.orientation === 'y'), (axis) => ({
        type: 'pan-axis-view', axisID: axis.axis.id,
        fraction: event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -0.1 : 0.1,
        phase: 'settled',
      }))
    } else recognized = false
    if (changed) event.preventDefault()
    return recognized
  }

  public diagnostics(): Pick<DOMChartLifecycleDiagnostics, 'listeners' | 'timers'> {
    return { listeners: this.#listeners, timers: this.#wheelTimer === 0 ? 0 : 1 }
  }

  public disconnect(): void {
    if (!this.#active) return
    this.#active = false
    try { this.#uninstall() }
    finally {
      this.#pendingTouchAction = null
      this.#applySurface(this.#touchAction, this.#drag)
    }
  }

  #applySurface(action: string, drag: string | null): void {
    if (this.#canvas.style.touchAction !== action) this.#canvas.style.touchAction = action
    if (this.#canvas.getAttribute('data-drag') === drag) return
    if (drag === null) this.#canvas.removeAttribute('data-drag')
    else this.#canvas.setAttribute('data-drag', drag)
  }

  #install(): void {
    if (!this.#active) return
    try {
      if (this.#navigation.drag !== 'none' || this.#navigation.pinch) {
        this.#listeners += 1; this.#canvas.addEventListener('pointerdown', this.#onPointerDown)
        this.#listeners += 1; this.#canvas.addEventListener('pointermove', this.#onPointerMove)
        this.#listeners += 1; this.#canvas.addEventListener('pointerup', this.#onPointerUp)
        this.#listeners += 1; this.#canvas.addEventListener('pointercancel', this.#onPointerCancel)
        this.#listeners += 1; this.#canvas.addEventListener('lostpointercapture', this.#onPointerCancel)
      }
      if (this.#navigation.wheel !== 'native') {
        this.#listeners += 1
        this.#canvas.addEventListener('wheel', this.#onWheel, { passive: false })
      }
    } catch (error) {
      this.#uninstall()
      throw error
    }
  }

  #uninstall(): void {
    if (this.#listeners > 0) {
      this.#canvas.removeEventListener('pointerdown', this.#onPointerDown)
      this.#canvas.removeEventListener('pointermove', this.#onPointerMove)
      this.#canvas.removeEventListener('pointerup', this.#onPointerUp)
      this.#canvas.removeEventListener('pointercancel', this.#onPointerCancel)
      this.#canvas.removeEventListener('lostpointercapture', this.#onPointerCancel)
      this.#canvas.removeEventListener('wheel', this.#onWheel)
    }
    this.#listeners = 0
    if (this.#wheelTimer !== 0) this.#view.clearTimeout(this.#wheelTimer)
    this.#wheelTimer = 0
    try { this.#endGesture(false) }
    finally { this.#suppressClick = null }
  }

  readonly #onPointerDown = (event: PointerEvent): void => {
    if (!this.#active || event.button !== 0) return
    if (this.#pointers.size === 0) this.#suppressClick = null
    if (this.#pointers.has(event.pointerId) || this.#pointers.size >= (this.#navigation.pinch ? 2 : 1)) return
    const point = this.#position(event)
    const axes = this.#axes(this.#getProjection())
    if (axes.length === 0) return
    try { this.#canvas.setPointerCapture?.(event.pointerId) } catch { return }
    this.#pointers.set(event.pointerId, point)
    if (this.#navigation.pinch && this.#pointers.size === 2) {
      const firstID = this.#pointers.keys().next().value as number
      const first = this.#pointers.get(firstID) as PointerPosition
      const midpoint = middle(first, point)
      const pinch: ActiveGesture<ID> = { mode: 'pinch', pointerIDs: [firstID, event.pointerId], axes, start: midpoint, last: midpoint,
        distance: distance(first, point), categories: new Map(), consumed: true }
      this.#gesture = pinch
      this.#publishPointerNavigation(pinch)
      if (this.#gesture !== pinch) return
      this.#zoomAxes(axes, 1, midpoint, 'start')
      return
    }
    if (this.#navigation.drag === 'none') return
    this.#gesture = { mode: this.#navigation.drag, pointerIDs: [event.pointerId], axes, start: point, last: point,
      distance: 0, categories: new Map(), consumed: false }
    this.#phase(axes, 'start')
  }

  readonly #onPointerMove = (event: PointerEvent): void => {
    if (!this.#active || !this.#pointers.has(event.pointerId) || this.#gesture === null) return
    const gesture = this.#gesture
    if (!this.#refreshGestureAxes(gesture)) return
    const point = this.#position(event)
    this.#pointers.set(event.pointerId, point)
    if (gesture.mode === 'pinch') {
      const first = this.#pointers.get(gesture.pointerIDs[0])
      const second = gesture.pointerIDs[1] === undefined ? undefined : this.#pointers.get(gesture.pointerIDs[1])
      if (first === undefined || second === undefined) return
      const nextDistance = distance(first, second)
      if (!(nextDistance > 0)) return
      const midpoint = middle(first, second)
      const factor = gesture.distance > 0 ? nextDistance / gesture.distance : 1
      gesture.distance = nextDistance
      gesture.last = midpoint
      if (Number.isFinite(factor) && factor > 0) this.#moveGesture(gesture, (axis) => ({ factor, anchor: axisAnchor(axis, midpoint) }))
      return
    }
    const region = gesture.mode !== 'pan'
    if (region) gesture.last = point
    if (!gesture.consumed) {
      const x = Math.abs(point.x - gesture.start.x)
      const y = Math.abs(point.y - gesture.start.y)
      if (gesture.mode === 'pan'
        ? !gesture.axes.some((axis) => (axis.axis.orientation === 'x' ? x : y) >= DRAG_THRESHOLD)
        : Math.max(x, y) < DRAG_THRESHOLD) return
      gesture.consumed = true
      this.#publishPointerNavigation(gesture)
      if (this.#gesture !== gesture || region) return
    } else if (region) {
      this.#publishPointerNavigation(gesture)
      return
    }
    const delta = { x: point.x - gesture.last.x, y: point.y - gesture.last.y }
    gesture.last = point
    this.#moveGesture(gesture, (axis) => ({
      fraction: -axisDelta(axis, delta) / (axis.descriptor.range.end - axis.descriptor.range.start),
    }))
  }

  readonly #onPointerUp = (event: PointerEvent): void => {
    const previous = this.#pointers.get(event.pointerId)
    if (previous === undefined) return
    const gesture = this.#gesture
    let failure: readonly [unknown] | undefined
    try {
      if (gesture !== null) {
        const point = this.#position(event)
        if (gesture.mode === 'pan' || gesture.mode === 'pinch') {
          if (point.x !== previous.x || point.y !== previous.y) this.#onPointerMove(event)
        } else if (this.#refreshGestureAxes(gesture)) this.#commitRegion(gesture, point)
      }
    } catch (error) { failure = [error] }
    try { if (this.#gesture === gesture) this.#endGesture(true) }
    catch (error) { failure ??= [error] }
    if (failure !== undefined) throw failure[0]
  }

  readonly #onPointerCancel = (event: PointerEvent): void => {
    if (!this.#pointers.has(event.pointerId)) return
    this.#pointers.delete(event.pointerId)
    this.#releasePointer(event.pointerId)
    this.#endGesture(true)
  }

  readonly #onWheel = (event: WheelEvent): void => {
    if (!this.#active || !matchesModifier(event, this.#navigation.wheelModifier)) return
    const projection = this.#getProjection()
    const axes = this.#unownedAxes(this.#axes(projection))
    if (projection === null || axes.length === 0) return
    const point = this.#position(event)
    const delta = wheelPixels(event, projection.viewport)
    const changed = this.#navigation.wheel === 'zoom'
      ? this.#zoomAxes(axes, Math.exp(-delta.y * 0.002), point, 'update')
      : this.#dispatchAxes(axes, (axis) => ({
        type: 'pan-axis-view', axisID: axis.axis.id,
        fraction: axis.axis.orientation === 'x'
          ? (Math.abs(delta.x) > Math.abs(delta.y) ? delta.x : delta.y) / Math.abs(axis.descriptor.range.end - axis.descriptor.range.start)
          : delta.y / Math.abs(axis.descriptor.range.end - axis.descriptor.range.start),
        phase: 'update',
      }))
    if (!changed) return
    if (event.cancelable) event.preventDefault()
    if (this.#wheelTimer !== 0) this.#view.clearTimeout(this.#wheelTimer)
    const affected = new Set(axes.map((axis) => axis.axis.id))
    this.#wheelTimer = this.#view.setTimeout(() => {
      this.#wheelTimer = 0
      if (!this.#active) return
      this.#phase(this.#unownedAxes(this.#axes(this.#getProjection())).filter((axis) => affected.has(axis.axis.id)), 'settled')
    }, 120)
  }

  #commitRegion(gesture: ActiveGesture<ID>, end: PointerPosition): void {
    if (Math.max(Math.abs(end.x - gesture.start.x), Math.abs(end.y - gesture.start.y)) < DRAG_THRESHOLD) return
    if (!gesture.consumed) {
      gesture.consumed = true
      this.#publishPointerNavigation(gesture)
      if (this.#gesture !== gesture) return
    }
    if (gesture.mode === 'zoom-region') {
      this.#dispatchGestureAxes(gesture.axes, (axis) => {
        const start = axis.geometryScale.invert(axis.axis.orientation === 'x' ? gesture.start.x : gesture.start.y)
        const finish = axis.geometryScale.invert(axis.axis.orientation === 'x' ? end.x : end.y)
        if (typeof start !== 'number' || typeof finish !== 'number') return null
        const minimum = Math.min(start, finish)
        const maximum = Math.max(start, finish)
        return {
          type: 'set-axis-view', axisID: axis.axis.id,
          visible: axis.axis.domain.kind === 'categorical'
            ? { kind: 'categorical', start: Math.floor(minimum), end: Math.ceil(maximum) }
            : { kind: 'continuous', minimum, maximum },
          phase: 'end',
        }
      })
      return
    }
    const x = gesture.axes.find((axis) => axis.axis.orientation === 'x')
    const y = gesture.axes.find((axis) => axis.axis.orientation === 'y')
    if (x !== undefined && y !== undefined) {
      const x1 = x.geometryScale.invert(gesture.start.x); const x2 = x.geometryScale.invert(end.x)
      const y1 = y.geometryScale.invert(gesture.start.y); const y2 = y.geometryScale.invert(end.y)
      if ([x1, x2, y1, y2].every((value) => typeof value === 'number')) this.#controller.dispatch({
        type: 'set-selection', selection: {
          type: 'domain-region', xAxisID: x.axis.id, xStart: Math.min(x1 as number, x2 as number), xEnd: Math.max(x1 as number, x2 as number),
          yAxisID: y.axis.id, yStart: Math.min(y1 as number, y2 as number), yEnd: Math.max(y1 as number, y2 as number),
        },
      })
    } else {
      const axis = x ?? y
      if (axis === undefined) return
      const first = axis.geometryScale.invert(axis.axis.orientation === 'x' ? gesture.start.x : gesture.start.y)
      const second = axis.geometryScale.invert(axis.axis.orientation === 'x' ? end.x : end.y)
      if (typeof first === 'number' && typeof second === 'number') {
        const start = Math.min(first, second)
        const end = Math.max(first, second)
        this.#controller.dispatch({
          type: 'set-selection', selection: {
            type: 'axis-interval', axisID: axis.axis.id,
            start: axis.axis.domain.kind === 'categorical' ? Math.floor(start) : start,
            end: axis.axis.domain.kind === 'categorical' ? Math.ceil(end) : end,
          },
        })
      }
    }
  }

  #endGesture(settled: boolean): void {
    const gesture = this.#gesture
    const navigation = this.#pointerNavigation
    this.#gesture = null
    if (gesture?.consumed) this.#suppressClick = gesture.pointerIDs
    const pointerIDs = Array.from(this.#pointers.keys())
    this.#pointers.clear()
    for (const pointerID of pointerIDs) this.#releasePointer(pointerID)
    if (this.#pendingTouchAction !== null) {
      const action = this.#pendingTouchAction
      this.#pendingTouchAction = null
      this.#applySurface(action, this.#pendingDrag)
    }
    let failure: readonly [unknown] | undefined
    try { if (gesture !== null && settled) this.#phase(gesture.axes, 'settled') }
    catch (error) { failure = [error] }
    try { if (this.#pointerNavigation === navigation) this.#publishPointerNavigation(null) }
    catch (error) { failure ??= [error] }
    if (failure !== undefined) throw failure[0]
  }

  #publishPointerNavigation(gesture: ActiveGesture<ID> | null): void {
    if (gesture === null && this.#pointerNavigation === null) return
    const region = gesture === null || gesture.mode === 'pan' || gesture.mode === 'pinch' ? undefined : this.#region(gesture)
    const value = gesture === null ? null : Object.freeze({
      mode: gesture.mode, axes: Object.freeze(gesture.axes.map((axis) => axis.axis.id)),
      ...(region === undefined ? {} : { region }),
    })
    this.#pointerNavigation = value
    this.#onPointerNavigationChange(value)
  }

  #region(gesture: ActiveGesture<ID>): DOMChartPointerRegion | undefined {
    const plot = this.#getProjection()?.layout?.plot
    if (plot === undefined) return undefined
    const horizontal = gesture.axes.some((axis) => axis.axis.orientation === 'x')
    const vertical = gesture.axes.some((axis) => axis.axis.orientation === 'y')
    const right = plot.x + plot.width
    const bottom = plot.y + plot.height
    const left = horizontal ? clamp(Math.min(gesture.start.x, gesture.last.x), plot.x, right) : plot.x
    const top = vertical ? clamp(Math.min(gesture.start.y, gesture.last.y), plot.y, bottom) : plot.y
    return Object.freeze({
      x: left, y: top,
      width: horizontal ? clamp(Math.max(gesture.start.x, gesture.last.x), plot.x, right) - left : plot.width,
      height: vertical ? clamp(Math.max(gesture.start.y, gesture.last.y), plot.y, bottom) - top : plot.height,
    })
  }

  #unownedAxes(axes: readonly ChartAxisLayout<ID>[]): readonly ChartAxisLayout<ID>[] {
    const owned = this.#pointerNavigation?.axes
    if (owned === undefined) return axes
    const ownedIDs = new Set(owned)
    return axes.filter((axis) => !ownedIDs.has(axis.axis.id))
  }

  #refreshGestureAxes(gesture: ActiveGesture<ID>, axes?: readonly ChartAxisLayout<ID>[]): boolean {
    const view = this.#controller.getSnapshot().state.view
    for (const axis of gesture.axes) {
      const current = view === null ? null : chartAxisView(view, axis.axis.id)
      if (current === null || current.scale !== axis.axis.scale
        || (current.orientation !== undefined && current.orientation !== axis.axis.orientation)) {
        this.#endGesture(true)
        return false
      }
    }
    if (axes !== undefined) {
      const ids = new Set(gesture.axes.map((axis) => axis.axis.id))
      const targets = axes.filter((axis) => ids.has(axis.axis.id))
      if (targets.length !== gesture.axes.length) {
        this.#endGesture(true)
        return false
      }
      gesture.axes = targets
    }
    return true
  }

  #moveGesture(
    gesture: ActiveGesture<ID>,
    movement: (axis: ChartAxisLayout<ID>) => { readonly fraction: number } | { readonly factor: number; readonly anchor: number },
  ): void {
    const view = this.#controller.getSnapshot().state.view
    if (view === null) return
    this.#dispatchGestureAxes(gesture.axes, (layout) => {
      const axisID = layout.axis.id
      const axis = chartAxisView(view, axisID)
      if (axis === null) return null
      const delta = movement(layout)
      if (axis.visible.kind !== 'categorical' || axis.base.kind !== 'categorical') return 'fraction' in delta
        ? { type: 'pan-axis-view', axisID, phase: 'update', ...delta }
        : { type: 'zoom-axis-view', axisID, phase: 'update', ...delta }
      const previous = gesture.categories.get(axisID)
      const visible = axis.visible
      const range = previous !== undefined && sameSlotBounds(previous.base, axis.base)
        && previous.minimumSpan === axis.minimumSpan && previous.maximumSpan === axis.maximumSpan
        && (sameSlotBounds(previous.accepted, visible) || sameSlotBounds(previous.proposed, visible))
        ? previous.range : visible
      const next = advanceChartCategoricalGesture(axis, range, delta)
      gesture.categories.set(axisID, { base: axis.base, accepted: visible, minimumSpan: axis.minimumSpan,
        maximumSpan: axis.maximumSpan, range: next.range, proposed: next.visible })
      return { type: 'set-axis-view', axisID, visible: next.visible, phase: 'update' }
    })
  }

  #dispatchGestureAxes(axes: readonly ChartAxisLayout<ID>[], action: (axis: ChartAxisLayout<ID>) => ChartViewAction<ID> | null): void {
    if (axes.length === 1) {
      const next = action(axes[0] as ChartAxisLayout<ID>)
      if (next !== null) this.#controller.dispatch(next)
      return
    }
    const actions = axes.flatMap((axis) => {
      const next = action(axis)
      return next === null ? [] : [next]
    })
    if (actions.length !== 0) this.#controller.dispatch({ type: 'apply-axis-view-actions', actions })
  }

  #releasePointer(pointerID: number): void {
    try { this.#canvas.releasePointerCapture?.(pointerID) } catch { /* capture may already be lost */ }
  }

  #phase(axes: readonly ChartAxisLayout<ID>[], phase: 'start' | 'end' | 'settled'): boolean {
    return this.#dispatchAxes(axes, (axis) => ({ type: 'pan-axis-view', axisID: axis.axis.id, fraction: 0, phase }))
  }

  #zoomAxes(
    axes: readonly ChartAxisLayout<ID>[],
    factor: number,
    point: PointerPosition | undefined,
    phase: 'start' | 'update' | 'settled',
  ): boolean {
    return this.#dispatchAxes(axes, (axis) => ({
      type: 'zoom-axis-view', axisID: axis.axis.id, factor,
      anchor: point === undefined ? 0.5 : axisAnchor(axis, point), phase,
    }))
  }

  #dispatchAxes(
    axes: readonly ChartAxisLayout<ID>[],
    action: (axis: ChartAxisLayout<ID>) => ChartViewAction<ID> | null,
  ): boolean {
    let changed = false
    let failure: readonly [unknown] | undefined
    for (const axis of axes) {
      const next = action(axis)
      if (next === null) continue
      try {
        const update = this.#controller.dispatch(next)
        if (!update.ok) continue
        if (update.value.commands.some((command) => command.type === 'view-phase' && command.changed)) changed = true
      } catch (error) { failure ??= [error] }
    }
    if (failure !== undefined) throw failure[0]
    return changed
  }

  #axes(projection: ChartProjection<ID> | null): readonly ChartAxisLayout<ID>[] {
    const layouts = projection?.layout?.axes
    const view = this.#controller.getSnapshot().state.view
    if (layouts === undefined || view === null) return []
    const enabled = new Set(view.axes.map((axis) => axis.axisID))
    const requested = this.#navigation.axes === undefined ? null : new Set(this.#navigation.axes)
    return layouts.filter((axis) => enabled.has(axis.axis.id) && (requested === null || requested.has(axis.axis.id)))
  }

  #position(event: MouseEvent | PointerEvent | WheelEvent): PointerPosition {
    const rect = this.#canvas.getBoundingClientRect()
    return {
      x: (event.clientX - rect.left) / clientScale(rect.width, this.#canvas.offsetWidth),
      y: (event.clientY - rect.top) / clientScale(rect.height, this.#canvas.offsetHeight),
    }
  }
}

function sameSlotBounds(left: ChartCategoricalGestureRange, right: ChartCategoricalGestureRange): boolean {
  return left.start === right.start && left.end === right.end
}

function sameNavigation<ID extends StableID>(a: NormalizedDOMChartNavigation<ID>, b: NormalizedDOMChartNavigation<ID>): boolean {
  return a.drag === b.drag && a.wheel === b.wheel && a.wheelModifier === b.wheelModifier && a.pinch === b.pinch
    && a.keyboard === b.keyboard && a.controlAlternative === b.controlAlternative
    && (a.axes === b.axes || (a.axes !== undefined && b.axes !== undefined && a.axes.length === b.axes.length
      && a.axes.every((axis, index) => axis === b.axes?.[index])))
}

function axisDelta(axis: ChartAxisLayout, delta: PointerPosition): number {
  return axis.axis.orientation === 'x' ? delta.x : delta.y
}

function axisAnchor(axis: ChartAxisLayout, point: PointerPosition): number {
  const pixel = axis.axis.orientation === 'x' ? point.x : point.y
  const range = axis.descriptor.range
  return Math.max(0, Math.min(1, (pixel - range.start) / (range.end - range.start)))
}

function touchAction(navigation: NormalizedDOMChartNavigation, axes: readonly ChartAxisLayout[]): string | null {
  if (navigation.pinch) return 'none'
  if (navigation.drag === 'none' || axes.length === 0) return null
  const x = axes.some((axis) => axis.axis.orientation === 'x')
  const y = axes.some((axis) => axis.axis.orientation === 'y')
  return x && y ? 'none' : x ? 'pan-y' : 'pan-x'
}

function matchesModifier(event: WheelEvent, modifier: NormalizedDOMChartNavigation['wheelModifier']): boolean {
  if (modifier === 'none') return !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey
  if (modifier === 'control') return event.ctrlKey
  if (modifier === 'meta') return event.metaKey
  if (modifier === 'alt') return event.altKey
  return event.shiftKey
}

function wheelPixels(event: WheelEvent, viewport: { readonly width: number; readonly height: number }): PointerPosition {
  const multiplier = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? Math.max(viewport.width, viewport.height) : 1
  return { x: event.deltaX * multiplier, y: event.deltaY * multiplier }
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.max(minimum, Math.min(maximum, value))
}

function distance(left: PointerPosition, right: PointerPosition): number {
  return Math.hypot(right.x - left.x, right.y - left.y)
}

function middle(left: PointerPosition, right: PointerPosition): PointerPosition {
  return { x: (left.x + right.x) / 2, y: (left.y + right.y) / 2 }
}
