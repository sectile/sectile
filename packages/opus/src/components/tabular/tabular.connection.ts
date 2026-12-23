import { isMotionEnabled } from '../../styles/css-duration'
import { observeReducedMotion } from '../../utils/reduced-motion'
import { OVERFLOW_REVEAL_DELAY, overflowRevealDuration } from '../overflow-text/overflow-reveal'

const CELL = '[data-part="cell"], [data-part="column-header"], [data-part="headerCell"]'
const CONTROLS = '[href], button, input, select, textarea, [contenteditable]'

/** Where the text of a cell is cut off: the label of a header that holds buttons, otherwise the cell itself. */
function revealTarget(cell: Element): HTMLElement | null {
  const label = cell.querySelector(':scope > .opus-tabular-heading > .opus-tabular-heading__label')
  const target = label ?? cell
  return target instanceof HTMLElement ? target : null
}

let unmarked: Set<Element> | undefined

/**
 * Marks a table whose motion is off. A zero-length fade that fills forwards ends hidden, so the saved outline needs
 * to know. Tables that mount together change the page between their mounts, so they are read together afterwards
 * and written after the last read; reading each at its own mount lays out the page once per table.
 */
function markStill(root: Element): void {
  if (unmarked !== undefined) {
    unmarked.add(root)
    return
  }
  const roots = unmarked = new Set([root])
  queueMicrotask(() => {
    unmarked = undefined
    const states = Array.from(roots, element => ({ element, still: !isMotionEnabled(element) }))
    for (const { element, still } of states) element.toggleAttribute('data-still', still)
  })
}

/**
 * Shows the whole of a cut-off cell or header text, as `OverflowText` does, for a table of any size.
 *
 * A cell or header holds no observer, listener or component of its own: its text is cut off by CSS alone. One
 * set of listeners on the table root finds the cell under the pointer or the keyboard focus, and after the
 * same pause `OverflowText` uses it measures that one element once. Text that fits costs that single
 * measurement and nothing else; text that does not scrolls into view with one scroll-position write per
 * frame on that one element, and a table has at most one revealing element. Keyboard focus reveals the cells
 * that take focus: a grid cell or a header through its buttons. A DataTable body cell is not
 * a focus stop by design (a table has no cell cursor), so the keyboard path to its full text is the `wrap`
 * overflow, which is Opus's default, or a DataGrid. Cells that hold controls
 * stay as they are, and where motion is reduced the whole text is offered as the title for as long as the
 * pointer or focus stays. Returns the disposer that removes every listener, timer and frame.
 */
export function bindTabularOverflowReveal(root: Element): () => void {
  const view = root.ownerDocument.defaultView
  if (view === null) return () => {}
  let hover: Element | null = null
  let focus: Element | null = null
  let current: Element | null = null
  let timer: number | undefined
  let frame = 0
  let revealed: HTMLElement | null = null
  let titled: Element | null = null

  const stop = (): void => {
    view.clearTimeout(timer)
    view.cancelAnimationFrame(frame)
    timer = undefined
    frame = 0
    if (revealed !== null) {
      revealed.scrollLeft = 0
      revealed.removeAttribute('data-revealing')
      revealed = null
    }
    if (titled !== null) {
      titled.removeAttribute('title')
      titled = null
    }
  }

  const reveal = (cell: Element): void => {
    timer = undefined
    const target = revealTarget(cell)
    if (target === null || !cell.isConnected || target.querySelector(CONTROLS) !== null) return
    const hidden = target.scrollWidth - target.clientWidth
    if (hidden <= 1) return
    if (!isMotionEnabled(target)) {
      const text = target.textContent?.trim() ?? ''
      if (text !== '' && !cell.hasAttribute('title')) {
        cell.setAttribute('title', text)
        titled = cell
      }
      return
    }
    const sign = view.getComputedStyle(target).direction === 'rtl' ? -1 : 1
    const duration = overflowRevealDuration(hidden)
    const start = view.performance.now()
    revealed = target
    target.setAttribute('data-revealing', '')
    const step = (now: number): void => {
      const progress = Math.min(1, (now - start) / duration)
      target.scrollLeft = sign * hidden * progress
      if (progress < 1) frame = view.requestAnimationFrame(step)
    }
    frame = view.requestAnimationFrame(step)
  }

  const update = (): void => {
    const next = hover ?? focus
    if (next === current) return
    stop()
    current = next
    if (next !== null) timer = view.setTimeout(reveal, OVERFLOW_REVEAL_DELAY, next)
  }

  const cellOf = (target: EventTarget | null): Element | null => {
    const cell = target instanceof Element ? target.closest(CELL) : null
    return cell !== null && root.contains(cell) ? cell : null
  }

  const over = (event: PointerEvent): void => {
    hover = event.pointerType === 'touch' || event.buttons !== 0 ? null : cellOf(event.target)
    update()
  }
  const out = (event: PointerEvent): void => {
    const next = cellOf(event.relatedTarget)
    if (hover !== null && next !== hover) {
      hover = null
      update()
    }
  }
  const focusIn = (event: FocusEvent): void => {
    const cell = cellOf(event.target)
    focus = cell !== null && (cell.matches(':focus-visible') || cell.querySelector(':focus-visible') !== null) ? cell : null
    update()
  }
  const focusOut = (event: FocusEvent): void => {
    if (cellOf(event.relatedTarget) !== focus) {
      focus = null
      update()
    }
  }

  markStill(root)
  const unobserveMotion = observeReducedMotion(root.ownerDocument, () => { markStill(root) })

  const options = { passive: true } as const
  root.addEventListener('pointerover', over as EventListener, options)
  root.addEventListener('pointerout', out as EventListener, options)
  root.addEventListener('focusin', focusIn as EventListener, options)
  root.addEventListener('focusout', focusOut as EventListener, options)
  return () => {
    stop()
    unobserveMotion?.()
    unmarked?.delete(root)
    root.removeAttribute('data-still')
    root.removeEventListener('pointerover', over as EventListener)
    root.removeEventListener('pointerout', out as EventListener)
    root.removeEventListener('focusin', focusIn as EventListener)
    root.removeEventListener('focusout', focusOut as EventListener)
  }
}
