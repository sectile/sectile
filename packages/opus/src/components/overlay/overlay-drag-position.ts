import { useTemplateRef, watch } from 'vue'
import { readElementScale } from '../../utils/element-geometry'

export type OverlayMovePoint = { x: number; y: number }
const origin = (): OverlayMovePoint => ({ x: 0, y: 0 })

export function useMovableOverlay(
  layout: () => HTMLElement | undefined | null,
  controls: () => HTMLElement | null,
  takeOffset: () => OverlayMovePoint,
  savedPosition: () => OverlayMovePoint | undefined,
) {
  const handle = useTemplateRef<HTMLElement>('handle')
  let point = origin()
  /** Where the user put it. A viewport without room for that place shows another one, until it has the room again. */
  let chosen = origin()
  let drag: { id: number; target: HTMLElement; press: OverlayMovePoint; saved: OverlayMovePoint; start: OverlayMovePoint; started: boolean } | undefined
  let suppressClick = false

  /**
   * A user keeps the panel, or at least its grip, inside the part of the page that shows. A page that is zoomed in, or
   * moved above a keyboard, shows another part all the time, and a panel that followed could never be seen as a whole.
   */
  function boundary(win: Window, shown: boolean) {
    const { visualViewport: visual, document: { documentElement: page } } = win
    return shown && visual
      ? { left: visual.offsetLeft, top: visual.offsetTop, width: visual.width, height: visual.height }
      : { left: 0, top: 0, width: page.clientWidth || win.innerWidth, height: page.clientHeight || win.innerHeight }
  }

  function frame(shown = true) {
    const box = layout()
    const win = box?.ownerDocument.defaultView
    if (!box || !win) return
    const rect = box.getBoundingClientRect()
    const scale = readElementScale(box, rect)
    if (!scale) return
    const { left, top, width, height } = boundary(win, shown)
    const style = win.getComputedStyle(box)
    const inset = (edge: string) => Number.parseFloat(style.getPropertyValue(`--opus-overlay-safe-${edge}`)) || 0
    const grip = (controls() ?? handle.value)?.getBoundingClientRect() ?? rect
    return {
      box, rect, grip, scale,
      bounds: {
        left: left + inset('left'),
        top: top + inset('top'),
        right: left + width - inset('right'),
        bottom: top + height - inset('bottom'),
      },
    }
  }

  function move(wish: OverlayMovePoint, shown = true) {
    const geometry = frame(shown)
    if (!geometry) return
    const { box, rect, grip, scale, bounds } = geometry
    const clamp = (wanted: number, start: number, end: number, lower: number, upper: number) =>
      Math.max(lower - start, Math.min(Math.max(lower - start, upper - end), wanted))
    const horizontal = rect.width <= bounds.right - bounds.left ? rect : grip
    const vertical = rect.height <= bounds.bottom - bounds.top ? rect : grip
    point = {
      x: point.x + clamp((wish.x - point.x) * scale.x, horizontal.left, horizontal.right, bounds.left, bounds.right) / scale.x,
      y: point.y + clamp((wish.y - point.y) * scale.y, vertical.top, vertical.bottom, bounds.top, bounds.bottom) / scale.y,
    }
    box.style.setProperty('--opus-overlay-move-x', `${point.x}px`)
    box.style.setProperty('--opus-overlay-move-y', `${point.y}px`)
  }

  function remember() {
    chosen = { ...point }
    const saved = savedPosition()
    if (saved) Object.assign(saved, point)
  }

  function cleanup(restore: boolean) {
    const current = drag
    drag = undefined
    const box = layout()
    if (!current) return
    current.target.ownerDocument.defaultView?.removeEventListener('keydown', escape, true)
    if (restore && current.started) move(current.saved)
    if (current.target.hasPointerCapture(current.id)) current.target.releasePointerCapture(current.id)
    box?.removeAttribute('data-opus-overlay-dragging')
  }

  /** Escape gives up the move, and only a later one reaches the overlay. */
  function escape(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !drag?.started) return
    event.preventDefault()
    event.stopImmediatePropagation()
    cleanup(true)
  }

  function down(event: PointerEvent) {
    if (event.defaultPrevented || !event.isPrimary || event.button !== 0 || drag) return
    const target = event.currentTarget as HTMLElement
    try {
      target.setPointerCapture(event.pointerId)
    } catch {
      return
    }
    suppressClick = false
    drag = {
      id: event.pointerId, target, press: { x: event.clientX, y: event.clientY },
      saved: { ...point }, start: { ...point }, started: false,
    }
  }

  function pointerMove(event: PointerEvent) {
    const current = drag
    if (!current || current.id !== event.pointerId) return
    const dx = event.clientX - current.press.x
    const dy = event.clientY - current.press.y
    if (!current.started) {
      if (Math.hypot(dx, dy) < 4) return
      current.started = true
      suppressClick = true
      // The window hears the key before the overlay does.
      current.target.ownerDocument.defaultView?.addEventListener('keydown', escape, true)
      layout()?.setAttribute('data-opus-overlay-dragging', '')
      const offset = takeOffset()
      current.start = { x: point.x + offset.x, y: point.y + offset.y }
    }
    const scale = frame()?.scale
    if (scale) move({ x: current.start.x + dx / scale.x, y: current.start.y + dy / scale.y })
    event.preventDefault()
  }

  function finish(event: PointerEvent, restore = false) {
    if (event.pointerId !== drag?.id) return
    if (drag.started && !restore) remember()
    cleanup(restore)
  }

  function acceptClick(event: MouseEvent) {
    if (!suppressClick || !event.detail) return true
    suppressClick = false
    event.preventDefault()
    return false
  }

  function nudge(x: number, y: number) {
    const scale = frame()?.scale
    if (!scale) return
    move({ x: point.x + x / scale.x, y: point.y + y / scale.y })
    remember()
  }

  watch(layout, (box, _, onCleanup) => {
    const win = box?.ownerDocument.defaultView
    if (!box || !win) return
    box.setAttribute('data-opus-overlay-movable', '')
    let closed = box.dataset['state'] === 'closed'
    function reset() {
      cleanup(false)
      point = origin()
      chosen = origin()
      box!.style.removeProperty('--opus-overlay-move-x')
      box!.style.removeProperty('--opus-overlay-move-y')
    }
    const fit = () => {
      if (!box.isConnected || box.hidden) reset()
      else if (box.dataset['state'] === 'closed') {
        closed = true
        cleanup(false)
      } else {
        if (closed) {
          closed = false
          reset()
        }
        if (box.inert) cleanup(false)
        else move(drag?.started ? point : savedPosition() ?? chosen, false)
      }
    }
    const fitAfterTransition = (event: TransitionEvent) => {
      if (event.target === box && event.propertyName === 'transform') fit()
    }
    const size = typeof win.ResizeObserver === 'function' ? new win.ResizeObserver(fit) : undefined
    size?.observe(box)
    const observer = new win.MutationObserver(fit)
    observer.observe(box, { attributeFilter: ['data-state', 'hidden', 'inert'] })
    // Entrance scaling can temporarily leave more room than the settled panel has.
    box.addEventListener('transitionend', fitAfterTransition)
    win.addEventListener('resize', fit)
    fit()
    onCleanup(() => {
      reset()
      box.removeAttribute('data-opus-overlay-movable')
      box.removeAttribute('data-opus-overlay-dragging')
      size?.disconnect()
      observer.disconnect()
      box.removeEventListener('transitionend', fitAfterTransition)
      win.removeEventListener('resize', fit)
    })
  }, { immediate: true, flush: 'post' })

  function center() {
    move(origin())
    remember()
  }

  return { handle, down, pointerMove, finish, acceptClick, nudge, center }
}
