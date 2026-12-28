import type { CalendarListLayout, CalendarListSizes } from '@sectile/temporal/calendar'

/** Indices of a list of periods: the ones to render and the one at the top. */
export interface CalendarListScrollRange {
  readonly first: number
  readonly last: number
  readonly top: number
}

export interface CalendarListScrollOptions {
  /** Scrolls the whole list, whose height the renderer lays out from the same sizes. */
  readonly scroller: HTMLElement
  /** An element as high as `scale` rows and one as high as `scale` titles of a period. Only their sizes are read. */
  readonly row: HTMLElement
  readonly title: HTMLElement
  /**
   * The element in the scroller that is as high as the list. It gets a least height, which keeps the position of a list
   * that is laid out narrower or without a width for a moment: the browser moves a list that is too low for its position.
   */
  readonly content?: HTMLElement
  /**
   * Default is 1. A browser rounds every length, to 1/64 pixel for example, and the position of a period multiplies the
   * height of a row by thousands. Elements that are as many times higher keep that error below a pixel.
   */
  readonly scale?: number
  readonly list: CalendarListLayout
  /** Shows a requested period in the middle rather than at the top, for periods without a title. */
  readonly center?: boolean
  readonly onChange: (range: CalendarListScrollRange) => void
}

export interface CalendarListScroll {
  /**
   * Puts the start of a period at the top, or the period in the middle with `center`, at once or as soon as the list has
   * a size. A list too low for `row`, counted from 0 inside the period, scrolls on until that row is in view.
   */
  show(index: number, row?: number): void
  /** Whether any part of a period is in view; false while the list has no size. */
  isVisible(index: number): boolean
  /** Takes over another list and shows the period it was made around. */
  setList(list: CalendarListLayout): void
  disconnect(): void
}

/** Periods rendered beyond the first and the last one in view. */
const BUFFER = 1

/**
 * Follows a scrolled list of periods. A scroll event reads one position and finds its period in logarithmic time, and
 * `onChange` hears only of another range. The position is written for `show` and when a size changes, never while the
 * list scrolls. Owns one scroll listener and one resize observer until it disconnects.
 */
export function createCalendarListScroll(options: CalendarListScrollOptions): CalendarListScroll {
  const { scroller, row, title, content, scale = 1, center = false, onChange } = options
  let { list } = options
  let least = ''
  // What the list shows at its top: a period and how far it has scrolled, as a part of its height. A period that was
  // asked for has the row to keep in view instead, and a later change of size places it again.
  let anchor: { readonly index: number; readonly part: number; readonly row?: number } = { index: list.around, part: 0, row: 0 }
  let sizes: CalendarListSizes = { row: 0, title: 0 }
  let height = 0
  let range: CalendarListScrollRange | undefined
  let connected = true
  // A list that is hidden loses its position at once, while the observer reports its size a frame later. Until then the
  // position says nothing about what the list shows.
  const sized = (): boolean => height > 0 && sizes.row > 0 && scroller.clientHeight > 0
  const start = (index: number): number => list.rowsBefore(index) * sizes.row + index * sizes.title
  const publish = (): void => {
    const { scrollTop } = scroller
    const first = Math.max(0, list.indexAt(scrollTop, sizes) - BUFFER)
    const last = Math.min(list.size - 1, list.indexAt(scrollTop + height, sizes) + BUFFER)
    // A period is the one being read until the next title reaches the top.
    const top = list.indexAt(scrollTop + sizes.title / 2, sizes)
    if (range?.first === first && range.last === last && range.top === top) return
    range = { first, last, top }
    onChange(range)
  }
  // Every change of the list or of its sizes places it again, so the least height is the one the list has.
  const keepHeight = (next: string): void => {
    if (content !== undefined && next !== least) content.style.minBlockSize = least = next
  }
  const place = (): void => {
    const { index, part, row: asked } = anchor, top = start(index), size = start(index + 1) - top
    keepHeight(`${Math.floor(start(list.size))}px`)
    scroller.scrollTop = asked === undefined ? top + part * size
      : Math.max(top - (center ? Math.max(0, height - size) / 2 : 0), top + sizes.title + (asked + 1) * sizes.row - height)
    publish()
  }
  const scrolled = (): void => {
    if (!sized()) return
    const { scrollTop } = scroller, index = list.indexAt(scrollTop, sizes), top = start(index)
    anchor = { index, part: Math.max(0, scrollTop - top) / (start(index + 1) - top) }
    publish()
  }
  // Border and content sizes are fractional and leave out the scale of an opening popup.
  const observer = new scroller.ownerDocument.defaultView!.ResizeObserver(entries => {
    if (!connected) return
    const before = [height, sizes.row, sizes.title]
    for (const { target, contentRect } of entries) {
      if (target === scroller) height = contentRect.height
      else sizes = target === row ? { ...sizes, row: contentRect.height / scale } : { ...sizes, title: contentRect.height / scale }
    }
    if (!sized()) return
    if (before[0] === 0 || before[1] !== sizes.row || before[2] !== sizes.title) place()
    else publish()
  })
  scroller.addEventListener('scroll', scrolled, { passive: true })
  for (const element of [scroller, row, title]) observer.observe(element)
  const show = (index: number, row = 0): void => {
    if (!connected) return
    anchor = { index: Math.min(Math.max(index, 0), list.size - 1), part: 0, row }
    if (sized()) place()
  }
  return {
    show,
    isVisible: index => sized() && index >= 0 && index < list.size
      && start(index) < scroller.scrollTop + height - 1 && start(index + 1) > scroller.scrollTop + 1,
    setList: (next) => {
      list = next
      range = undefined
      show(next.around)
    },
    disconnect: () => {
      if (!connected) return
      connected = false
      observer.disconnect()
      scroller.removeEventListener('scroll', scrolled)
      keepHeight('')
    },
  }
}
