import type { ObjectDirective } from 'vue'
import { isMotionEnabled, readCssDuration } from '../../styles/css-duration'

/** What a calendar grid shows, such as one month: `index` grows with time, and pages of one unit are compared. */
export interface CalendarPage {
  readonly unit: 'week' | 'month' | 'year' | 'years'
  readonly index: number
}

/** How far a new page slides in, in pixels. It stays within the padding of a calendar's panel. */
const SHIFT = 12
const running = new WeakMap<HTMLElement, Animation>()

/**
 * Slides a calendar grid in from the side it moves toward when it shows an earlier or later page, whichever input moved
 * it. The grid keeps its elements and shows the new page at once, so a press during the motion acts on what is seen.
 * A page that replaces a moving one goes on from its present opacity, so fast presses do not make the grid blink. A
 * change of unit, such as from the days of a month to the months of a year, is no move.
 */
export const vCalendarPage: ObjectDirective<HTMLElement, CalendarPage> = {
  updated(grid, { value, oldValue }) {
    if (!oldValue || value.unit !== oldValue.unit || value.index === oldValue.index) return
    const view = grid.ownerDocument.defaultView
    if (!view || typeof grid.animate !== 'function' || !isMotionEnabled(grid)) return
    const style = view.getComputedStyle(grid), previous = running.get(grid)
    const forward = value.index > oldValue.index === (style.direction !== 'rtl')
    const opacity = previous === undefined ? '0' : style.opacity
    const options = { duration: readCssDuration(style, '--opus-motion-standard'), easing: style.getPropertyValue('--opus-ease-out').trim() || 'ease-out' }
    previous?.cancel()
    if (!(options.duration > 0)) return
    const animation = grid.animate([{ opacity, translate: `${forward ? SHIFT : -SHIFT}px 0` }, { opacity: '1', translate: '0 0' }], options)
    running.set(grid, animation)
    const settle = () => { if (running.get(grid) === animation) running.delete(grid) }
    animation.onfinish = settle
    animation.oncancel = settle
  },
  beforeUnmount(grid) { running.get(grid)?.cancel() },
}
