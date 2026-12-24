import type { CalendarMonthList, CalendarMonthSizes } from '@sectile/temporal/calendar'

/** Indices of a month list: the months to render and the month at the top. */
export interface CalendarMonthScrollRange {
  readonly first: number
  readonly last: number
  readonly top: number
}

export interface CalendarMonthScrollOptions {
  /** Scrolls the whole list, whose height the renderer lays out from the same sizes. */
  readonly scroller: HTMLElement
  /** An element as high as `scale` weeks and one as high as `scale` titles of a month. Only their sizes are read. */
  readonly week: HTMLElement
  readonly title: HTMLElement
  /**
   * Default is 1. A browser rounds every length, to 1/64 pixel for example, and the position of a month multiplies the
   * height of a week by thousands. Elements that are as many times higher keep that error below a pixel.
   */
  readonly scale?: number
  readonly months: CalendarMonthList
  /** The index shown first. Default is the month the list was made around. */
  readonly month?: number
  readonly onChange: (range: CalendarMonthScrollRange) => void
}

export interface CalendarMonthScroll {
  /** Puts the start of a month at the top, at once or as soon as the list has a size. */
  showMonth(index: number): void
  /** Whether any part of a month is in view; false while the list has no size. */
  isVisible(index: number): boolean
  /** Takes over another list and shows one of its months. */
  setMonths(months: CalendarMonthList, month?: number): void
  disconnect(): void
}

/** Months rendered beyond the first and the last one in view. */
const BUFFER = 1

/**
 * Follows a scrolled list of months. A scroll event reads one position and finds its month in logarithmic time, and
 * `onChange` hears only of another range. The position is written for `showMonth` and when a size changes, never while
 * the list scrolls. Owns one scroll listener and one resize observer until it disconnects.
 */
export function createCalendarMonthScroll(options: CalendarMonthScrollOptions): CalendarMonthScroll {
  const { scroller, week, title, scale = 1, onChange } = options
  let { months } = options
  // What the list shows at its top: a month and how far it has scrolled, as a part of its height.
  let anchor = { index: options.month ?? months.around, part: 0 }
  let sizes: CalendarMonthSizes = { week: 0, title: 0 }
  let height = 0
  let range: CalendarMonthScrollRange | undefined
  let connected = true
  const sized = (): boolean => height > 0 && sizes.week > 0
  const start = (index: number): number => months.weeksBefore(index) * sizes.week + index * sizes.title
  const publish = (): void => {
    const { scrollTop } = scroller
    const first = Math.max(0, months.indexAt(scrollTop, sizes) - BUFFER)
    const last = Math.min(months.size - 1, months.indexAt(scrollTop + height, sizes) + BUFFER)
    // A month is the one being read until the next title reaches the top.
    const top = months.indexAt(scrollTop + sizes.title / 2, sizes)
    if (range?.first === first && range.last === last && range.top === top) return
    range = { first, last, top }
    onChange(range)
  }
  const place = (): void => {
    const top = start(anchor.index)
    scroller.scrollTop = top + anchor.part * (start(anchor.index + 1) - top)
    publish()
  }
  const scrolled = (): void => {
    if (!sized()) return
    const { scrollTop } = scroller, index = months.indexAt(scrollTop, sizes), top = start(index)
    anchor = { index, part: Math.max(0, scrollTop - top) / (start(index + 1) - top) }
    publish()
  }
  // Border and content sizes are fractional and leave out the scale of an opening popup.
  const observer = new scroller.ownerDocument.defaultView!.ResizeObserver(entries => {
    if (!connected) return
    const before = [height, sizes.week, sizes.title]
    for (const { target, contentRect } of entries) {
      if (target === scroller) height = contentRect.height
      else sizes = target === week ? { ...sizes, week: contentRect.height / scale } : { ...sizes, title: contentRect.height / scale }
    }
    if (!sized()) return
    if (before[0] === 0 || before[1] !== sizes.week || before[2] !== sizes.title) place()
    else publish()
  })
  scroller.addEventListener('scroll', scrolled, { passive: true })
  for (const element of [scroller, week, title]) observer.observe(element)
  const showMonth = (index: number): void => {
    if (!connected) return
    anchor = { index: Math.min(Math.max(index, 0), months.size - 1), part: 0 }
    if (sized()) place()
  }
  return {
    showMonth,
    isVisible: index => sized() && index >= 0 && index < months.size
      && start(index) < scroller.scrollTop + height - 1 && start(index + 1) > scroller.scrollTop + 1,
    setMonths: (next, month = next.around) => {
      months = next
      range = undefined
      showMonth(month)
    },
    disconnect: () => {
      if (!connected) return
      connected = false
      observer.disconnect()
      scroller.removeEventListener('scroll', scrolled)
    },
  }
}
