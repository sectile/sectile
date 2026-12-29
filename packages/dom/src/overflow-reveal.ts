/** Text that its box cuts off, and that is shown whole while the pointer or the keyboard focus rests on it. */
import { clampRect, type Rect } from '@sectile/core/geometry'
import { pointerRests } from './interaction/gesture.js'
import { hoverDelay } from './overlay/hover-intent.js'

/** One line of text and what its box hides of it. */
export interface CutOffText {
  readonly box: HTMLElement
  /** How many pixels of the line the box hides, always above zero. */
  readonly hidden: number
  readonly direction: 'ltr' | 'rtl'
}

/** What a presentation did to show the whole text. */
export interface ShownText {
  /** Puts back what it changed. */
  hide(): void
  /** It lies over what stands beside the text, so Escape hides it, and so does a page that scrolls. */
  readonly covers?: boolean
}

export interface OverflowRevealOptions {
  /** The pointer and the focus are followed inside this element. */
  readonly root: HTMLElement
  /**
   * The box that cuts off the text of an element inside `root`, or null where there is none. Without it the root is
   * that box. One connection can serve every cell of a table this way.
   */
  readonly find?: (target: Element) => HTMLElement | null
  /** How long the pointer or the focus rests before the text is measured, in milliseconds. Defaults to 300. */
  readonly delay?: number
  /**
   * Answers the pointer or the focus at once, before the delay, as by taking the ellipsis away. Nothing is measured yet,
   * so a box whose text fits is given too, but none that holds a control. Returns what puts the box back.
   */
  readonly prepare?: (box: HTMLElement) => () => void
  /** Shows the whole text. It is not asked for text that fits, or that holds a control, which must not move. */
  readonly show: (text: CutOffText) => ShownText
}

export interface OverflowRevealConnection {
  /** Hides the text, and shows it again after the delay if it is still cut off. */
  refresh(): void
  disconnect(): void
}

const CONTROLS = '[href], button, input, select, textarea, [tabindex], [contenteditable]'
const DELAY = 300
const WINDOW_GAP = 8

/**
 * Follows one box at a time. Text that fits costs one measurement per rest, and only the box that is rested on is
 * observed, so the cost follows what a person does and not how many boxes there are.
 */
export function createOverflowReveal({ root, find, delay, prepare, show }: OverflowRevealOptions): OverflowRevealConnection {
  const wait = hoverDelay(delay, DELAY)
  const view = root.ownerDocument.defaultView
  if (view === null) return { refresh() {}, disconnect() {} }
  let pointed: HTMLElement | null = null, focused: HTMLElement | null = null
  let box: HTMLElement | null = null, width = 0
  let shown: ShownText | undefined, putBack: (() => void) | undefined
  let timer: number | undefined, frame = 0
  let size: ResizeObserver | undefined, content: MutationObserver | undefined

  const boxOf = (target: EventTarget | null): HTMLElement | null => {
    if (target === null || !root.contains(target as Element)) return null
    return find === undefined ? root : find(target as Element)
  }
  const hide = (): void => {
    view.clearTimeout(timer)
    const held = shown, prepared = putBack
    shown = putBack = undefined
    view.removeEventListener('keydown', dismiss, true)
    view.removeEventListener('scroll', refresh, true)
    held?.hide()
    prepared?.()
  }
  const refresh = (): void => {
    hide()
    if (box === null) return
    if (prepare !== undefined && box.querySelector(CONTROLS) === null) putBack = prepare(box)
    timer = view.setTimeout(measure, wait)
  }
  // The text can cover its neighbours, so this Escape is for it and for nothing below it.
  const dismiss = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || event.isComposing) return
    event.preventDefault()
    event.stopPropagation()
    hide()
  }
  const observe = (target: HTMLElement): void => {
    width = target.clientWidth
    if (typeof view.ResizeObserver === 'function') {
      size ??= new view.ResizeObserver(() => { if (box !== null && box.clientWidth !== width) refresh() })
      size.observe(target)
    }
    if (typeof view.MutationObserver === 'function') {
      content ??= new view.MutationObserver(refresh)
      content.observe(target, { subtree: true, childList: true, characterData: true })
    }
  }
  const measure = (): void => {
    if (box === null || !box.isConnected) return
    observe(box)
    const hidden = box.scrollWidth - width
    if (width <= 0 || hidden <= 0 || box.querySelector(CONTROLS) !== null) return
    shown = show({ box, hidden, direction: view.getComputedStyle(box).direction === 'rtl' ? 'rtl' : 'ltr' })
    if (shown.covers !== true) return
    view.addEventListener('keydown', dismiss, true)
    view.addEventListener('scroll', refresh, { capture: true, passive: true })
  }
  const settle = (): void => {
    const next = pointed ?? focused
    if (next === box) return
    size?.disconnect()
    content?.disconnect()
    box = next
    refresh()
  }

  const over = (event: PointerEvent): void => {
    const from = event.relatedTarget as Node | null
    // One that comes from outside is new. Safari does not tell that it left when the panel under it had just gone.
    if (from?.isConnected === true && !root.contains(from)) {
      pointed = null
      settle()
    }
    pointed = pointerRests(event) && event.buttons === 0 ? boxOf(event.target) : null
    settle()
  }
  const out = (event: PointerEvent): void => {
    if (boxOf(event.relatedTarget) === pointed) return
    pointed = null
    settle()
  }
  // A composite control can move the focus before the browser has decided whether it is visible.
  const readFocus = (): void => {
    frame = 0
    const { activeElement } = root.getRootNode() as Document | ShadowRoot
    focused = activeElement?.matches(':focus-visible') ? boxOf(activeElement) : null
    settle()
  }
  const focusMoved = (): void => { if (frame === 0) frame = view.requestAnimationFrame(readFocus) }

  const passive = { passive: true }
  root.addEventListener('pointerover', over, passive)
  root.addEventListener('pointerout', out, passive)
  root.addEventListener('focusin', focusMoved, passive)
  root.addEventListener('focusout', focusMoved, passive)
  root.addEventListener('keydown', focusMoved, passive)
  if (root.contains((root.getRootNode() as Document | ShadowRoot).activeElement ?? null)) focusMoved()
  return {
    refresh,
    disconnect() {
      root.removeEventListener('pointerover', over)
      root.removeEventListener('pointerout', out)
      root.removeEventListener('focusin', focusMoved)
      root.removeEventListener('focusout', focusMoved)
      root.removeEventListener('keydown', focusMoved)
      view.cancelAnimationFrame(frame)
      pointed = null
      focused = null
      settle()
    },
  }
}

/**
 * Lays a panel that repeats a cut-off text over that text, in the top layer, so that both begin at the same place. The
 * panel stays inside the window. It has `position: fixed`, and can size itself by `--sectile-position-anchor-width`,
 * the width of the text it covers. Hiding the panel, by removing it or by `hidePopover`, is left to its owner.
 */
export function placeWholeText(panel: HTMLElement, text: HTMLElement): void {
  const cut = text.getBoundingClientRect()
  panel.style.setProperty('--sectile-position-anchor-width', `${cut.width}px`)
  if (panel.hasAttribute('popover') && typeof panel.showPopover === 'function') panel.showPopover()
  const { ownerDocument: { defaultView: view, documentElement } } = panel
  if (view === null) return
  const { width, height } = panel.getBoundingClientRect()
  const { direction, paddingLeft, paddingRight, paddingTop } = view.getComputedStyle(panel)
  const start = panel.clientLeft + (Number.parseFloat(direction === 'rtl' ? paddingRight : paddingLeft) || 0)
  const top = panel.clientTop + (Number.parseFloat(paddingTop) || 0)
  const wanted: Rect = { x: direction === 'rtl' ? cut.right + start - width : cut.left - start, y: cut.top - top, width, height }
  const { clientWidth, clientHeight } = documentElement
  const placed = clampRect(wanted, {
    x: WINDOW_GAP, y: WINDOW_GAP, width: Math.max(0, clientWidth - 2 * WINDOW_GAP), height: Math.max(0, clientHeight - 2 * WINDOW_GAP),
  })
  panel.style.left = `${placed.x}px`
  panel.style.top = `${placed.y}px`
}
