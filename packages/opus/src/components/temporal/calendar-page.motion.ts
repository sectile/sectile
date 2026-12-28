import type { ObjectDirective } from 'vue'
import { isMotionEnabled, readCssDuration } from '../../styles/css-duration'
import { observeReducedMotion } from '../../utils/reduced-motion'

/** What a calendar grid shows, such as one month: `index` grows with time, and pages of one unit are compared. */
export interface CalendarPage {
  readonly unit: 'week' | 'month' | 'year' | 'years'
  readonly index: number
}

/** The space between the page that leaves and the one that follows it, in pixels. */
const GAP = 16

interface Move {
  /** The copy of the page that leaves, which lies over the grid. */
  readonly leaving: HTMLElement
  /** Where the page that leaves stands when the move starts, in pixels from its place. */
  readonly from: number
  readonly later: boolean
}

const captured = new WeakMap<HTMLElement, Move>()
const running = new WeakMap<HTMLElement, () => void>()
/** The grids that no frame has shown since they were mounted. */
const unshown = new WeakSet<HTMLElement>()

/** The rows that turn with the page: the names of the weekdays stay where they are. */
const pageRows = (grid: HTMLElement) => (Array.from(grid.children) as HTMLElement[]).filter(row => row.querySelector('[role="columnheader"]') === null)

const turns = (page: CalendarPage, old: CalendarPage | null | undefined): old is CalendarPage =>
  old != null && page.unit === old.unit && page.index !== old.index

function turnPage(grid: HTMLElement, { leaving, from }: Move, { duration, forward }: { readonly duration: number; readonly forward: boolean }): void {
  grid.after(leaving)
  const place = grid.getBoundingClientRect(), copy = leaving.getBoundingClientRect()
  Object.assign(leaving.style, {
    left: `${place.left - copy.left}px`, top: `${place.top - copy.top}px`, width: `${place.width}px`, height: `${place.height}px`,
  })
  grid.setAttribute('data-opus-calendar-page', 'arriving')
  const distance = (place.width + GAP) * (forward ? 1 : -1)
  // A turn from rest starts gently; one that takes over a moving page keeps its pace.
  const options = { duration, easing: from === 0 ? 'cubic-bezier(0.4, 0, 0.2, 1)' : 'cubic-bezier(0.2, 0.8, 0.2, 1)' }
  const slide = (rows: HTMLElement[], start: number, end: number) => rows.map(row => row.animate([{ translate: `${start}px 0` }, { translate: `${end}px 0` }], { ...options, fill: 'both' }))
  const animations = [...slide(pageRows(leaving), from, from - distance), ...slide(pageRows(grid), from + distance, 0)]
  const stop = () => {
    if (running.get(grid) !== stop) return
    running.delete(grid)
    stopObserving?.()
    for (const animation of animations) animation.cancel()
    leaving.remove()
    grid.removeAttribute('data-opus-calendar-page')
  }
  const stopObserving = observeReducedMotion(grid.ownerDocument, reduced => { if (reduced) stop() })
  running.set(grid, stop)
  const last = animations.at(-1)
  if (last === undefined) stop()
  else last.onfinish = stop
}

/**
 * Turns the page of a calendar grid that shows an earlier or later one, whichever input moved it: the old page slides
 * out and the new one follows it from the side the calendar moves toward. The grid itself shows the new page at once and
 * a copy without input shows the old one, so a press during the motion acts on the page that arrives. A page that is
 * turned while it moves goes on from where it stands. A change of unit, such as from the days of a month to the months
 * of a year, turns no page, and neither does a calendar that is not on the screen yet: one that a server rendered last
 * month goes to this month while the page loads.
 *
 * One turn copies one grid, animates its rows and removes the copy when it ends, is replaced or the grid goes.
 */
export const vCalendarPage: ObjectDirective<HTMLElement, CalendarPage> = {
  mounted(grid) {
    unshown.add(grid)
    grid.ownerDocument.defaultView?.requestAnimationFrame(() => { unshown.delete(grid) })
  },
  beforeUpdate(grid, { value, oldValue }) {
    if (!turns(value, oldValue) || unshown.has(grid)) return
    const stop = running.get(grid)
    if (typeof grid.animate !== 'function' || !grid.offsetWidth || !isMotionEnabled(grid)) {
      stop?.()
      return
    }
    const row = stop === undefined ? undefined : pageRows(grid)[0]
    const from = row === undefined ? 0 : row.getBoundingClientRect().left - grid.getBoundingClientRect().left
    stop?.()
    const leaving = grid.cloneNode(true) as HTMLElement
    leaving.inert = true
    leaving.setAttribute('aria-hidden', 'true')
    leaving.setAttribute('data-opus-calendar-page', 'leaving')
    for (const element of [leaving, ...leaving.querySelectorAll('[id]')]) element.removeAttribute('id')
    captured.set(grid, { leaving, from, later: value.index > oldValue.index })
  },
  updated(grid) {
    const move = captured.get(grid)
    captured.delete(grid)
    const view = grid.ownerDocument.defaultView
    if (move === undefined || !view) return
    const style = view.getComputedStyle(grid)
    const duration = readCssDuration(style, '--opus-motion-standard') * 320 / 220
    if (duration > 0) turnPage(grid, move, { duration, forward: move.later === (style.direction !== 'rtl') })
  },
  beforeUnmount(grid) {
    captured.delete(grid)
    running.get(grid)?.()
  },
}
