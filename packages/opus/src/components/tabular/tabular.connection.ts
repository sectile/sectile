import { useOverflowReveal, type CutOffText, type ShownText } from '@sectile/vue/overflow-reveal'
import { watch, type Ref } from 'vue'
import { isMotionEnabled } from '../../styles/css-duration'
import { observeReducedMotion } from '../../utils/reduced-motion'
import { overflowRevealDuration } from '../overflow-text/overflow-reveal'

const CELL = '[data-part="cell"], [data-part="column-header"], [data-part="headerCell"]'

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

/** Offers the whole text of a cell as its title. */
function titleCell({ box }: CutOffText): ShownText {
  const cell = box.closest(CELL), text = box.textContent?.trim() ?? ''
  if (cell === null || text === '' || cell.hasAttribute('title')) return { hide() {} }
  cell.setAttribute('title', text)
  return { hide() { cell.removeAttribute('title') } }
}

/**
 * Moves the line of a cell to its end, with one write per frame. Firefox scrolls no `td`, so there the indent moves a cell
 * of text alone. It sizes no column, because a cell that cuts its text claims no width for it.
 */
function slideCell(text: CutOffText): ShownText {
  const { box, hidden, direction } = text
  const end = direction === 'rtl' ? -hidden : hidden
  box.scrollLeft = end
  const scrolls = box.scrollLeft !== 0
  box.scrollLeft = 0
  if (!scrolls && box.childElementCount > 0) return titleCell(text)
  const duration = overflowRevealDuration(hidden)
  const start = performance.now()
  const step = (now: number): void => {
    const progress = Math.min(1, (now - start) / duration)
    if (scrolls) box.scrollLeft = end * progress
    else box.style.textIndent = `${-hidden * progress}px`
    if (progress < 1) frame = requestAnimationFrame(step)
  }
  let frame = requestAnimationFrame(step)
  return {
    hide() {
      cancelAnimationFrame(frame)
      if (scrolls) box.scrollLeft = 0
      else box.style.removeProperty('text-indent')
    },
  }
}

/**
 * Shows the whole of a cut-off cell or header text, as `OverflowText` does, for a table of any size.
 *
 * A cell or header holds no observer, listener or component of its own: its text is cut off by CSS alone, and one
 * connection on the table root serves the cell under the pointer or the keyboard focus. Keyboard focus reveals the
 * cells that take focus: a grid cell or a header through its buttons. A DataTable body cell is not
 * a focus stop by design (a table has no cell cursor), so the keyboard path to its full text is the `wrap`
 * overflow or a DataGrid. Where motion is reduced the whole text is offered as the title for as long as the
 * pointer or focus stays.
 */
export function useTabularOverflowReveal(root: Readonly<Ref<HTMLElement | undefined>>): void {
  useOverflowReveal({
    root,
    find(target) {
      const cell = target.closest(CELL)
      return cell !== null && root.value?.contains(cell) ? revealTarget(cell) : null
    },
    prepare(box) {
      box.setAttribute('data-revealing', '')
      return () => { box.removeAttribute('data-revealing') }
    },
    show: text => isMotionEnabled(text.box) ? slideCell(text) : titleCell(text),
  })
  watch(root, (element, _, onCleanup) => {
    if (element === undefined) return
    markStill(element)
    const unobserveMotion = observeReducedMotion(element.ownerDocument, () => { markStill(element) })
    onCleanup(() => {
      unobserveMotion?.()
      unmarked?.delete(element)
      element.removeAttribute('data-still')
    })
  }, { flush: 'sync' })
}

const ROW = '[data-part="row"]'
const MERGED = ':scope > :is([rowspan], [data-row-span])'
const HIGHLIGHT = 'data-opus-span-highlight'
/** The longest merged cell whose group shares hover and focus, which bounds the rows one event reads. */
const LONGEST_GROUP = 6

/** Adds the rows of every merged group that holds the row: the owner of a cell of N rows and the N - 1 rows after it. */
function addMergedGroups(row: Element, group: Set<Element>): void {
  let owner: Element | null = row
  for (let distance = 0; owner !== null && distance < LONGEST_GROUP; distance += 1, owner = owner.previousElementSibling) {
    for (const cell of owner.querySelectorAll(MERGED)) {
      const span = Number(cell.getAttribute('rowspan') ?? cell.getAttribute('data-row-span'))
      if (span < 2 || span > LONGEST_GROUP || distance >= span) continue
      let member: Element | null = owner
      for (let offset = 0; member !== null && offset < span; offset += 1, member = member.nextElementSibling) group.add(member)
    }
  }
}

/**
 * Marks the rows of a merged group while the pointer or the focus is on one of them, for the stylesheet to paint the
 * group as one row. A selector that asks an earlier row about the focus of a later one, `:has(+ *:focus-within)`, makes
 * WebKit check the whole document whenever focus moves, on pages without a table too.
 *
 * An event that stays on its row does nothing. Another one reads at most `LONGEST_GROUP` rows and writes the rows whose
 * mark changes. The one observer lives only while a group is marked: a row that leaves the table with the pointer or
 * the focus sends no event. Returns the disposer that removes the listeners, the observer and the marks.
 */
export function bindTabularMergedHighlight(root: Element): () => void {
  let hover: Element | null = null
  let focus: Element | null = null
  let marked = new Set<Element>()
  let observer: MutationObserver | undefined

  const unobserve = (): void => {
    observer?.disconnect()
    observer = undefined
  }
  const apply = (): void => {
    const next = new Set<Element>()
    if (hover !== null) addMergedGroups(hover, next)
    if (focus !== null && focus !== hover) addMergedGroups(focus, next)
    for (const row of marked) if (!next.has(row)) row.removeAttribute(HIGHLIGHT)
    for (const row of next) if (!marked.has(row)) row.setAttribute(HIGHLIGHT, '')
    marked = next
    if (next.size === 0) unobserve()
    else if (observer === undefined) {
      observer = new MutationObserver(() => {
        if (hover !== null && !root.contains(hover)) hover = null
        if (focus !== null && !(root.contains(focus) && focus.contains(root.ownerDocument.activeElement))) focus = null
        apply()
      })
      observer.observe(root, { childList: true, subtree: true })
    }
  }
  /** The row of this table, not a row of a table inside one of its cells. */
  const rowOf = (target: EventTarget | null): Element | null => {
    let found: Element | null = null
    let row = target instanceof Element ? target.closest(ROW) : null
    while (row !== null && root.contains(row)) {
      found = row
      row = row.parentElement?.closest(ROW) ?? null
    }
    return found
  }
  const setHover = (row: Element | null): void => {
    if (row === hover) return
    hover = row
    apply()
  }
  const setFocus = (row: Element | null): void => {
    if (row === focus) return
    focus = row
    apply()
  }
  const over = (event: PointerEvent): void => { setHover(event.pointerType === 'touch' ? null : rowOf(event.target)) }
  const out = (event: PointerEvent): void => { if (event.pointerType !== 'touch') setHover(rowOf(event.relatedTarget)) }
  const focusIn = (event: FocusEvent): void => { setFocus(rowOf(event.target)) }
  const focusOut = (event: FocusEvent): void => { setFocus(rowOf(event.relatedTarget)) }

  const options = { passive: true } as const
  root.addEventListener('pointerover', over as EventListener, options)
  root.addEventListener('pointerout', out as EventListener, options)
  root.addEventListener('focusin', focusIn as EventListener, options)
  root.addEventListener('focusout', focusOut as EventListener, options)
  return () => {
    root.removeEventListener('pointerover', over as EventListener)
    root.removeEventListener('pointerout', out as EventListener)
    root.removeEventListener('focusin', focusIn as EventListener)
    root.removeEventListener('focusout', focusOut as EventListener)
    hover = null
    focus = null
    apply()
  }
}
