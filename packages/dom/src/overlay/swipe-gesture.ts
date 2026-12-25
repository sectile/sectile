/**
 * The one swipe-to-close gesture: start distance, flick and cancel rules, `data-swipe` values and the movement
 * properties. It knows no family and no placement; a family says which surface a press is on.
 */
import { isEventInside } from '../interact-outside.js'
import { eventOrigin, gestureParent, protectsNativeInteraction } from '../interaction/gesture.js'

export type SwipeSide = 'top' | 'right' | 'bottom' | 'left'

export interface SwipeSurface {
  readonly surface: HTMLElement
  /** A press on the handle swipes even where the surface would scroll or select. */
  readonly handle: HTMLElement | undefined
  /** Elements that show the movement, such as the surface and its backdrop. */
  readonly painted: readonly HTMLElement[]
  readonly side: SwipeSide
}

export interface SwipeThresholds {
  readonly distance: number
  readonly velocity: number
}

export interface SwipeGestureOptions {
  readonly targets: readonly HTMLElement[]
  /** The swipeable surface of a press, or nothing while it must not move. */
  readonly find: (event: PointerEvent) => SwipeSurface | undefined
  readonly thresholds: () => SwipeThresholds
  /**
   * Whether the user is selecting text in the surface instead, asked at the press with its event and once more before
   * the surface moves. Absent where a swipe may start on text.
   */
  readonly selecting?: (surface: HTMLElement, press?: PointerEvent) => boolean
  /** Asks to close; false means refused at once. */
  readonly dismiss: (surface: SwipeSurface, event: PointerEvent) => boolean
  /** Read one frame after an accepted request: a surface that is still open was refused. */
  readonly open: (surface: SwipeSurface) => boolean
}

export interface SwipeGesture {
  /** The surface of the press that is being tracked. */
  readonly pressed: HTMLElement | undefined
  setEnabled(enabled: boolean): void
  /** Releases the press and returns a moving surface. */
  cancel(): void
  /** Removes the movement from these elements, and releases a press or a pending frame of a surface among them. */
  reset(painted: readonly HTMLElement[]): void
}

interface Press {
  readonly target: SwipeSurface
  readonly pointerID: number
  readonly capture: HTMLElement
  readonly startMain: number
  readonly startCross: number
  readonly startTime: number
  contentOrigin: Element | undefined
  movement: number
  active: boolean
  ownsCapture: boolean
}

const ignoreAttribute = 'data-sectile-swipe-ignore'
export const movementProperties = ['--sectile-swipe-movement-x', '--sectile-swipe-movement-y', '--sectile-swipe-progress'] as const

/** An accepted request whose surface may turn out to be still open. */
interface Request {
  readonly surface: HTMLElement
  readonly cancelFrame: () => void
  readonly check: () => void
}

export function createSwipeGesture(options: SwipeGestureOptions): SwipeGesture {
  let enabled = false
  let press: Press | undefined
  let request: Request | undefined

  const takeRequest = (): Request | undefined => {
    const current = request
    request = undefined
    current?.cancelFrame()
    return current
  }
  const clear = (): void => {
    const current = press
    press = undefined
    if (current?.active && (current.capture.hasPointerCapture?.(current.pointerID) ?? true)) {
      current.capture.releasePointerCapture?.(current.pointerID)
    }
  }
  const settle = ({ painted }: SwipeSurface): void => {
    for (const element of painted) {
      element.setAttribute('data-swipe', 'cancel')
      element.style.setProperty(movementProperties[0], '0px')
      element.style.setProperty(movementProperties[1], '0px')
      element.style.setProperty(movementProperties[2], '0')
    }
  }
  const cancel = (): void => {
    const current = press
    clear()
    if (current?.active) settle(current.target)
  }
  // A pending capture can be revoked before the browser fires gotpointercapture.
  const revoked = (current: Press): boolean => current.ownsCapture && !current.capture.hasPointerCapture(current.pointerID)

  const begin = (event: PointerEvent): void => {
    // A pointer that presses again was released where this surface could not see it.
    if (press && (event.pointerId === press.pointerID || revoked(press))) cancel()
    if (press || !enabled || event.defaultPrevented || event.button !== 0 || event.isPrimary === false || isIgnored(event.target)) return
    const target = options.find(event)
    if (!target) return
    const { surface, handle } = target
    const content = handle === undefined || !isEventInside(event, handle)
    const origin = eventOrigin(event)
    if (content && (origin === undefined || protectsNativeInteraction(origin, surface, ignoreAttribute)
      || options.selecting?.(surface, event))) return
    // The answer to the previous request is due now: this press may be on another surface.
    takeRequest()?.check()
    const vertical = isVertical(target.side)
    press = {
      target, pointerID: event.pointerId, capture: handle ?? surface,
      startMain: vertical ? event.clientY : event.clientX,
      startCross: vertical ? event.clientX : event.clientY,
      startTime: event.timeStamp,
      contentOrigin: content ? origin : undefined,
      movement: 0, active: false, ownsCapture: false,
    }
  }

  const move = (event: PointerEvent): void => {
    // A press is captured only once it moves the surface, so a release beside the surface shows by the next movement.
    if (event.pointerId === press?.pointerID && (event.buttons & 1) === 0) cancel()
    else track(event)
  }

  const track = (event: PointerEvent): void => {
    const current = press
    if (current === undefined || event.pointerId !== current.pointerID) return
    if (revoked(current)) { cancel(); return }
    const { side, surface, painted } = current.target
    const vertical = isVertical(side)
    const main = vertical ? event.clientY : event.clientX
    const movement = outwardMovement(side, current.startMain, main)
    const crossMovement = Math.abs((vertical ? event.clientX : event.clientY) - current.startCross)
    if (!current.active) {
      if (event.defaultPrevented || (current.contentOrigin !== undefined && options.selecting?.(surface))) { cancel(); return }
      if (Math.max(movement, crossMovement) < 6) return
      if (movement <= 0 || crossMovement > movement
        || (current.contentOrigin !== undefined && canScrollInGesture(current.contentOrigin, surface, vertical, main - current.startMain))) {
        cancel(); return
      }
      current.contentOrigin = undefined
      try { current.capture.setPointerCapture?.(event.pointerId) }
      catch (error) { cancel(); throw error }
      current.ownsCapture = current.capture.hasPointerCapture?.(event.pointerId) === true
      current.active = true
      for (const element of painted) element.setAttribute('data-swipe', 'move')
    }
    current.movement = Math.max(0, movement)
    paint(current)
    if (event.cancelable) event.preventDefault()
  }

  const finish = (event: PointerEvent): void => {
    if (event.pointerId !== press?.pointerID) return
    if (press.active) track(event)
    const current = press
    if (current === undefined || event.pointerId !== current.pointerID) return
    const velocity = current.movement / Math.max(1, event.timeStamp - current.startTime)
    const { distance, velocity: flick } = options.thresholds()
    if (!current.active || (current.movement < distance && (current.movement < 16 || velocity < flick))) { cancel(); return }
    const { target } = current
    for (const element of target.painted) element.setAttribute('data-swipe', 'end')
    clear()
    if (!options.dismiss(target, event)) { settle(target); return }
    // An application that controls the open state or a list refuses by leaving the surface open.
    const view = target.surface.ownerDocument.defaultView
    if (!view?.requestAnimationFrame) return
    const check = (): void => { if (options.open(target)) settle(target) }
    const frame = view.requestAnimationFrame(() => { request = undefined; check() })
    request = { surface: target.surface, check, cancelFrame: () => { view.cancelAnimationFrame(frame) } }
  }

  const abort = (event: PointerEvent): void => {
    if (press === undefined || event.pointerId !== press.pointerID) return
    if (event.type === 'lostpointercapture' && (!press.active || event.target !== press.capture)) return
    cancel()
  }

  const listeners = [['pointerdown', begin], ['pointermove', move], ['pointerup', finish], ['pointercancel', abort], ['lostpointercapture', abort]] as const

  return {
    get pressed() { return press?.target.surface },
    setEnabled(next) {
      if (next === enabled) return
      if (!next) clear()
      for (const target of options.targets) {
        for (const [type, listener] of listeners) {
          if (next) target.addEventListener(type, listener)
          else target.removeEventListener(type, listener)
        }
      }
      enabled = next
    },
    cancel,
    reset(painted) {
      if (press && painted.includes(press.target.surface)) clear()
      if (request && painted.includes(request.surface)) takeRequest()
      for (const element of painted) {
        element.removeAttribute('data-swipe')
        for (const property of movementProperties) element.style.removeProperty(property)
      }
    },
  }
}

function paint({ target: { surface, side, painted }, movement }: Press): void {
  const signed = side === 'top' || side === 'left' ? -movement : movement
  const vertical = isVertical(side)
  const bounds = surface.getBoundingClientRect()
  const progress = Math.min(1, movement / Math.max(1, vertical ? bounds.height : bounds.width))
  for (const element of painted) {
    element.style.setProperty(movementProperties[0], vertical ? '0px' : `${signed}px`)
    element.style.setProperty(movementProperties[1], vertical ? `${signed}px` : '0px')
    element.style.setProperty(movementProperties[2], String(progress))
  }
}

function isVertical(side: SwipeSide): boolean { return side === 'top' || side === 'bottom' }
function outwardMovement(side: SwipeSide, start: number, current: number): number { return side === 'top' || side === 'left' ? start - current : current - start }
function isIgnored(target: EventTarget | null): boolean {
  const closest = (target as Element | null)?.closest
  return typeof closest === 'function' && closest.call(target, `[${ignoreAttribute}]`) !== null
}

// Admission reads only the origin's ancestor chain, once before claiming a drag.
// Active motion retains no scroll-port collection and does not re-read this chain.
function canScrollInGesture(origin: Element, root: HTMLElement, vertical: boolean, delta: number): boolean {
  const view = root.ownerDocument.defaultView
  if (view === null) return false
  for (let element: Element | null = origin; element !== null; element = gestureParent(element)) {
    const style = view.getComputedStyle(element)
    const overflow = vertical ? style.overflowY : style.overflowX
    if (overflow === 'auto' || overflow === 'scroll' || overflow === 'overlay') {
      const range = vertical ? element.scrollHeight - element.clientHeight : element.scrollWidth - element.clientWidth
      if (range > 0) {
        const position = vertical ? element.scrollTop : element.scrollLeft
        const minimum = !vertical && style.direction === 'rtl' ? -range : 0
        const maximum = !vertical && style.direction === 'rtl' ? 0 : range
        if (delta > 0 ? position > minimum : position < maximum) return true
      }
    }
    if (element === root) break
  }
  return false
}
