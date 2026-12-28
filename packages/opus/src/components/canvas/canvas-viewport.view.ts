import { useMediaGesture, type MediaGestureInput } from '@sectile/vue/media-gesture'
import { computed, shallowRef, watch, type Ref } from 'vue'
import { useShortcuts } from '../headless/keyboard-shortcuts'
import type { CanvasViewportProps, CanvasViewportView } from './canvas-viewport.contracts'
import { useElementSize } from '../headless/element-size'

type Point = { x: number; y: number }
const fitPadding = 16
const panStep = 32
const defaultLimits = { min: 25, max: 400 }

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function limitOffset(offset: number, viewport: number, sheet: number) {
  const visibleEdge = Math.min(panStep, viewport / 2, sheet / 2)
  const limit = (viewport + sheet) / 2 - visibleEdge
  return clamp(Number.isFinite(offset) ? offset : 0, -limit, limit)
}

function midpoint(a: Point, b: Point) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

export function useCanvasViewportView(area: Readonly<Ref<HTMLElement | null>>, props: CanvasViewportProps, view: Ref<CanvasViewportView | null>) {
  const size = useElementSize(area)
  const ready = computed(() => [size.value.width, size.value.height, props.width, props.height]
    .every(value => Number.isFinite(value) && value > 0))
  const active = computed(() => props.interactive === true && ready.value)
  const limits = computed(() => {
    const value = props.zoomLimits
    return value && value.min > 0 && Number.isFinite(value.min) && Number.isFinite(value.max) && value.max >= value.min
      ? value : defaultLimits
  })
  const fitScale = computed(() => {
    if (!ready.value) return 1
    const { width, height } = size.value
    const scale = Math.min(Math.max(1, width - fitPadding * 2) / props.width, Math.max(1, height - fitPadding * 2) / props.height)
    return Number.isFinite(scale) && scale > 0 ? scale : 1
  })
  const baseScale = computed(() => {
    const preferred = props.pixelsPerUnit
    return preferred !== undefined && preferred > 0 && Number.isFinite(preferred) ? preferred : fitScale.value
  })
  const fitZoom = computed(() => limitZoom(Math.floor(fitScale.value / baseScale.value * 100)))
  const zoom = computed(() => limitZoom(view.value?.zoom ?? fitZoom.value))
  const scale = computed(() => baseScale.value * zoom.value / 100)
  const center = computed(() => ({ x: size.value.width / 2, y: size.value.height / 2 }))
  const sheet = computed(() => ({ width: props.width * scale.value, height: props.height * scale.value }))
  const offset = computed(() => visibleOffset({ x: (view.value?.x ?? 0) * scale.value, y: (view.value?.y ?? 0) * scale.value }, scale.value))
  const origin = computed(() => ({
    x: center.value.x + offset.value.x - sheet.value.width / 2,
    y: center.value.y + offset.value.y - sheet.value.height / 2,
  }))
  const panning = shallowRef(false)

  function limitZoom(value: number) {
    return clamp(Number.isFinite(value) ? value : 100, limits.value.min, limits.value.max)
  }

  function visibleOffset(point: Point, pixelsPerUnit: number) {
    const { width, height } = size.value
    return {
      x: limitOffset(point.x, width, props.width * pixelsPerUnit),
      y: limitOffset(point.y, height, props.height * pixelsPerUnit),
    }
  }

  interface Placement { offset: Point; zoom: number }
  const placement = (): Placement => ({ offset: offset.value, zoom: zoom.value })

  /** Moves what lies at `before` in `from` to `after`, as far as the limits allow. */
  function moveView(before: Point, after: Point, requestedZoom = zoom.value, from = placement()) {
    if (!ready.value) return
    const nextZoom = limitZoom(requestedZoom)
    const ratio = nextZoom / from.zoom
    const { x, y } = center.value
    const pixelsPerUnit = baseScale.value * nextZoom / 100
    const next = visibleOffset({
      x: after.x - x + (x + from.offset.x - before.x) * ratio,
      y: after.y - y + (y + from.offset.y - before.y) * ratio,
    }, pixelsPerUnit)
    view.value = { x: next.x / pixelsPerUnit, y: next.y / pixelsPerUnit, zoom: nextZoom }
  }

  // Every step counts from where the fingers began, so a way past a limit and back ends where it started.
  type Held = { from: Placement } & ({ kind: 'drag'; before: Point } | { kind: 'pinch'; before: readonly [Point, Point] })
  let held: Held | undefined

  function move(input: MediaGestureInput) {
    if (input.kind === 'drag') {
      if (held?.kind !== 'drag') held = { kind: 'drag', from: placement(), before: input.before }
      const measured = gesture.measure([held.before, input.after])
      if (measured.ok) moveView(...measured.value.points, held.from.zoom, held.from)
      return
    }

    if (held?.kind !== 'pinch') held = { kind: 'pinch', from: placement(), before: input.before }
    const measured = gesture.measure([...held.before, ...input.after])
    if (!measured.ok) return
    const [beforeA, beforeB, afterA, afterB] = measured.value.points
    const before = Math.hypot(beforeA.x - beforeB.x, beforeA.y - beforeB.y)
    const after = Math.hypot(afterA.x - afterB.x, afterA.y - afterB.y)
    const { from } = held
    moveView(midpoint(beforeA, beforeB), midpoint(afterA, afterB), before > 0 ? from.zoom * after / before : from.zoom, from)
  }

  const gesture = useMediaGesture({
    element: area,
    active,
    admitPointer: input => props.admitPointer?.(input) ?? !input.protectedOrigin,
    onStart() {
      // A pointer did it, so the ring of the keyboard stays away.
      area.value?.focus({ preventScroll: true, focusVisible: false })
      held = undefined
      panning.value = true
      return true
    },
    onMove: move,
    onEnd() {
      held = undefined
      panning.value = false
    },
  })
  watch([() => props.width, () => props.height, () => props.pixelsPerUnit], () => gesture.cancel(), { flush: 'sync' })

  function hasFocus() {
    return active.value && (area.value?.matches(':focus') ?? false)
  }

  function panBy(x: number, y: number) {
    return { repeat: true, handler: () => moveView({ x: 0, y: 0 }, { x, y }) }
  }

  useShortcuts({
    ArrowLeft: panBy(panStep, 0),
    ArrowRight: panBy(-panStep, 0),
    ArrowUp: panBy(0, panStep),
    ArrowDown: panBy(0, -panStep),
    Home: fit,
  }, { target: area, enabled: hasFocus })

  function wheel(event: WheelEvent) {
    if (!hasFocus() || !ready.value || panning.value || event.defaultPrevented || !event.cancelable || event.altKey || event.metaKey) return
    const { deltaX, deltaY, deltaMode } = event
    if (!Number.isFinite(deltaX) || !Number.isFinite(deltaY) || deltaX === 0 && deltaY === 0) return
    // Pixels of the wheel are pixels of the screen, as those of a drag, also where an ancestor scales the area.
    const start = { x: event.clientX, y: event.clientY }
    const measured = gesture.measure([start, { x: start.x - deltaX, y: start.y - deltaY }])
    if (!measured.ok) return
    const { viewport, points: [point, scrolled] } = measured.value
    const lineHeight = () => Number.parseFloat(getComputedStyle(event.currentTarget as Element).lineHeight) || 16
    const unit = deltaMode === 1 ? { x: lineHeight(), y: lineHeight() } : { x: viewport.width, y: viewport.height }
    const end = deltaMode === 0 ? scrolled : { x: point.x - deltaX * unit.x, y: point.y - deltaY * unit.y }

    event.preventDefault()
    if (event.ctrlKey) moveView(point, point, zoom.value * Math.exp((end.y - point.y) / 200))
    else moveView(point, end)
  }

  function zoomBy(percentagePoints: number) {
    moveView(center.value, center.value, zoom.value + percentagePoints)
  }

  function fit() {
    if (!ready.value) return
    gesture.cancel()
    view.value = { zoom: fitZoom.value, x: 0, y: 0 }
  }

  watch([ready, view], ([measured, current]) => {
    if (measured && current === null) fit()
  }, { flush: 'post' })

  return { size, ready, scale, zoom, limits, sheet, origin, panning, fit, zoomBy, wheel }
}
