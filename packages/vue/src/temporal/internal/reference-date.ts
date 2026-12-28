/** The day that the application gives to what is rendered, and the day of a calendar without one. */
import { computed, getCurrentInstance, inject, onMounted, shallowRef, type ComputedRef, type InjectionKey } from 'vue'
import type { TemporalFormatter } from '@sectile/dom/temporal/format'
import { compareDateValues, formatDateValue, parseDateValue, type DateValue } from '@sectile/temporal/date-field'
import type { TemporalEditingFormats } from './editing-format-contract.js'

export interface TemporalContext {
  readonly referenceDate: ComputedRef<DateValue>
  /** Whether the application gave the reference date. Otherwise it is the day of the clock where this runs. */
  readonly isGiven: () => boolean
  readonly referenceInstant: ComputedRef<number | undefined>
  readonly formatter: ComputedRef<TemporalFormatter | undefined>
  readonly editingFormats: ComputedRef<TemporalEditingFormats | undefined>
}

export const temporalContextKey: InjectionKey<TemporalContext> = Symbol('SectileTemporal')

export function currentReferenceDate(now: Date = new Date()): DateValue {
  return Object.freeze({ year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() })
}

export interface CalendarDay {
  /** The day that a calendar without a value starts at. */
  readonly referenceDate: ComputedRef<DateValue>
  /** The day that the cells mark as today. */
  readonly today: ComputedRef<DateValue | null>
  /**
   * The day the server rendered this calendar on, when it hydrates markup that marks one and the application gave none.
   * The calendar starts at it, so that its first render is the markup, and goes to `referenceDate` once it is mounted.
   */
  readonly rendered: DateValue | null
}

/**
 * The days of the calendar that is being set up. The server renders on a day of its own, hours or months before a browser
 * hydrates the page, and Vue takes over the attributes of the server without a look at them. A calendar that starts at
 * another day than its markup would keep the marks and the dates of the server on its cells.
 */
export function useCalendarDay(scope: string, read: () => DateValue | undefined): CalendarDay {
  const context = inject(temporalContextKey, undefined), fallback = context === undefined ? currentReferenceDate() : undefined
  const referenceDate = computed<DateValue>(previous => keepDay(previous, read() ?? context?.referenceDate.value ?? fallback!))
  // Vue has given the component the node that it hydrates; a component that it mounts has none yet.
  const start = getCurrentInstance()!.vnode.el as Node | null
  if (start === null || read() !== undefined || context?.isGiven() === true) return { referenceDate, today: referenceDate, rendered: null }
  const rendered = readMarkedDay(start, scope, referenceDate.value), mounted = shallowRef(false)
  onMounted(() => { mounted.value = true })
  return { referenceDate, today: computed(previous => mounted.value ? keepDay(previous, referenceDate.value) : rendered), rendered }
}

const keepDay = (previous: DateValue | null | undefined, next: DateValue): DateValue =>
  previous != null && compareDateValues(previous, next) === 0 ? previous : next

/**
 * The day that a calendar marks as today in its markup, which starts at a node, or null when none of its cells is today.
 * A month or a year stands for `day` when that is in it, and otherwise for its first day.
 */
function readMarkedDay(start: Node, scope: string, day: DateValue): DateValue | null {
  const elements: Element[] = []
  // A fragment stands between two comments, and the fragments in it as well.
  let depth = 0
  for (let node: Node | null = start; node !== null; node = node.nextSibling) {
    if (node.nodeType === 1) elements.push(node as Element)
    else if (node.nodeType === 8) depth += (node as Comment).data === '[' ? 1 : (node as Comment).data === ']' ? -1 : 0
    if (depth <= 0) break
  }
  // A day says more than a month, and a month more than a year.
  for (const unit of ['date', 'month', 'year']) {
    const name = `data-sectile-picker-${unit}`, selector = `[${name}][aria-current="date"][data-scope="${scope}"]`
    for (const element of elements) {
      const text = (element.matches(selector) ? element : element.querySelector(selector))?.getAttribute(name)?.padStart(4, '0')
      if (text === undefined) continue
      if (formatDateValue(day).startsWith(text)) return day
      const marked = parseDateValue(`${text}-01-01`.slice(0, 10))
      return marked.ok ? marked.value : null
    }
  }
  return null
}
