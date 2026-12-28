import {
  computed, h, mergeProps, nextTick, onBeforeUnmount, onMounted, provide, shallowRef, useTemplateRef, watch,
  type ComputedRef, type CSSProperties, type VNodeChild,
} from 'vue'
import {
  createCalendarListScroll, type CalendarListScroll, type CalendarListScrollRange, type CalendarMonthValue, type CalendarPolicies,
} from '@sectile/dom/temporal/calendar'
import { formatDateValue, type DateValue } from '@sectile/dom/temporal/date-field'
import type { CalendarList } from '@sectile/temporal/calendar'
import { monthListKey, usePickerMonthRoot } from '../picker.js'

type PickerPeriod = CalendarMonthValue | { readonly year: number }
/** A period, or a date in it that has to be in view as well. */
export interface PickerListTarget { readonly year: number; readonly month?: number; readonly day?: number }
type PickerListRoot = ReturnType<typeof usePickerMonthRoot>

export interface PickerListConfig<Period extends PickerPeriod, Group extends object> {
  /** The `data-part` of the scroller and of one period. */
  readonly parts: readonly [list: string, period: string]
  /** Whether a period has a title above its rows. One without is shown in the middle, as nothing marks its start. */
  readonly titled: boolean
  /** The periods around a date, inside the bounds of the picker. */
  create(around: DateValue, root: PickerListRoot): CalendarList<Period> & { indexOf(date: DateValue): number }
  /** What the slot of a period receives. It is kept while the period stays rendered. */
  group(period: Period, root: PickerListRoot): Group
}

export interface PickerListRender<Period, Group> {
  readonly attrs: Readonly<Record<string, unknown>>
  readonly label?: ((period: Period) => string) | undefined
  readonly slot?: ((group: Group) => VNodeChild) | undefined
}

export interface PickerList<Period, Group> {
  /** The period being read, at the top of the list. */
  readonly visible: ComputedRef<Period>
  /** Shows a period, also when it is highlighted already, and the row of its date in it. */
  show(date: PickerListTarget): void
  render(options: PickerListRender<Period, Group>): VNodeChild
}

const row = 'var(--sectile-calendar-row-size, 2.5rem)', title = 'var(--sectile-calendar-title-size, 2.5rem)'
/** The probes are this many rows and titles high, because the browser rounds a length and a long list multiplies the error. */
const scale = 4096

const samePeriod = (first: PickerPeriod, second: PickerPeriod): boolean =>
  first.year === second.year && ('month' in first ? first.month : 1) === ('month' in second ? second.month : 1)

/**
 * A scrolled list of periods inside the grid of a picker. It renders the periods in view, one on each side and the one
 * of the highlighted date, so the tab stop of the grid is always there. The height of a row and of a title come from
 * `--sectile-calendar-row-size` and `--sectile-calendar-title-size`.
 */
export function usePickerList<Period extends PickerPeriod, Group extends object>(part: string, config: PickerListConfig<Period, Group>): PickerList<Period, Group> {
  const { parts, titled, create, group } = config
  /** Lengths are left to CSS, so a change of width lays the list out again without another render. */
  const extent = (rows: number, titles: number): string => titled ? `calc(${rows} * ${row} + ${titles} * ${title})` : `calc(${rows} * ${row})`
  const root = usePickerMonthRoot(part)
  provide(monthListKey, true)
  const scroller = useTemplateRef<HTMLElement>('scroller'), content = useTemplateRef<HTMLElement>('content')
  const rowProbe = useTemplateRef<HTMLElement>('row'), titleProbe = useTemplateRef<HTMLElement>('title')
  const firstRange = ({ around, size }: CalendarList<Period>): CalendarListScrollRange => ({ first: around, last: Math.min(around + 2, size - 1), top: around })
  const list = shallowRef(create(root.state.value.highlightedValue, root))
  const range = shallowRef(firstRange(list.value))
  // Until it is mounted the list starts at its first period, so that a server render shows it without a scroll position.
  const mounted = shallowRef(false)
  const opened = computed<boolean>(previous => previous === true || root.state.value.open)
  const visible = computed<Period>(previous => {
    const period = list.value.at(range.value.top)
    return previous !== undefined && samePeriod(previous, period) ? previous : period
  })
  interface Entry { readonly index: number; readonly period: Period; readonly group: Group }
  let renderedList: CalendarList<Period> | undefined
  const rendered = computed<readonly Entry[]>(previous => {
    const periods = list.value, { first, last } = range.value
    const highlighted = periods.indexOf(root.state.value.highlightedValue)
    const indices = Array.from({ length: last - first + 1 }, (_entry, offset) => first + offset)
    if (highlighted >= 0 && highlighted < first) indices.unshift(highlighted)
    else if (highlighted > last) indices.push(highlighted)
    const known = renderedList === periods ? previous : undefined
    renderedList = periods
    const next = indices.map(index => {
      const period = periods.at(index)
      return known?.find(entry => entry.index === index) ?? { index, period, group: group(period, root) }
    })
    return known?.length === next.length && next.every((entry, index) => entry === known[index]) ? known : next
  })
  let scroll: CalendarListScroll | undefined
  /** Shows a date the list holds; one beyond the bounds leaves it at the nearest period. */
  const place = (date: DateValue): boolean => {
    const index = list.value.indexOf(date)
    if (index >= 0) scroll?.show(index, list.value.rowOf(date))
    return index >= 0
  }
  const replace = (around: DateValue): void => {
    list.value = create(around, root)
    range.value = firstRange(list.value)
    void nextTick(() => {
      scroll?.setList(list.value)
      place(around)
    })
  }
  const show = (target: PickerListTarget): void => {
    const date: DateValue = { month: 1, day: 1, ...target }
    if (!place(date)) replace(date)
  }
  watch(() => root.state.value.highlightedValue, value => { if (list.value.indexOf(value) < 0) replace(value) })
  watch(() => {
    const { min, max, weekStartsOn }: CalendarPolicies = root.policies() ?? {}
    return [min && formatDateValue(min), max && formatDateValue(max), weekStartsOn].join()
  }, () => { replace({ month: 1, ...visible.value, day: 1 }) })
  // Focus that moves inside the grid brings its cell into view itself. Every other change of period is shown here.
  watch(() => root.state.value.highlightedValue, value => {
    const index = list.value.indexOf(value)
    if (index >= 0 && !root.gridHasFocus() && scroll !== undefined && !scroll.isVisible(index)) place(value)
  }, { flush: 'post' })
  watch(() => root.state.value.open, open => { if (open) show(root.state.value.highlightedValue) }, { flush: 'post' })
  watch(scroller, (element, _previous, onCleanup) => {
    if (element === null || content.value === null || rowProbe.value === null || titleProbe.value === null) return
    mounted.value = true
    const connection = scroll = createCalendarListScroll({
      scroller: element, content: content.value, row: rowProbe.value, title: titleProbe.value, scale, list: list.value, center: !titled,
      onChange: next => { range.value = next },
    })
    place(root.state.value.highlightedValue)
    onCleanup(() => { connection.disconnect(); scroll = undefined })
  }, { flush: 'post' })
  onBeforeUnmount(() => { scroll?.disconnect(); scroll = undefined })
  const render = ({ attrs, label, slot }: PickerListRender<Period, Group>): VNodeChild => {
    if (!opened.value) return null
    const periods = list.value, origin = mounted.value ? 0 : periods.around, end = mounted.value ? periods.size : range.value.last + 1
    const before = periods.rowsBefore(origin)
    return h('div', mergeProps(attrs, {
      ref: 'scroller', tabindex: -1, 'data-scope': root.scope, 'data-part': parts[0],
      style: { position: 'relative', overflowX: 'clip', overflowY: 'auto', overflowAnchor: 'none' } satisfies CSSProperties,
    }), [
      h('div', { 'aria-hidden': 'true', style: { position: 'absolute', inlineSize: 0, blockSize: 0, overflow: 'hidden', visibility: 'hidden' } satisfies CSSProperties }, [
        h('div', { ref: 'row', style: { blockSize: extent(scale, 0) } satisfies CSSProperties }),
        h('div', { ref: 'title', style: { blockSize: extent(0, scale) } satisfies CSSProperties }),
      ]),
      h('div', { ref: 'content', style: { position: 'relative', blockSize: extent(periods.rowsBefore(end) - before, end - origin) } satisfies CSSProperties },
        rendered.value.map(entry => h('div', {
          key: entry.index, role: 'rowgroup', 'aria-label': label?.(entry.period), 'data-scope': root.scope, 'data-part': parts[1],
          style: {
            position: 'absolute', insetInline: 0,
            insetBlockStart: extent(periods.rowsBefore(entry.index) - before, entry.index - origin),
            blockSize: extent(periods.rowsBefore(entry.index + 1) - periods.rowsBefore(entry.index), 1),
          } satisfies CSSProperties,
        }, [slot?.(entry.group)]))),
    ])
  }
  return { visible, show, render }
}

/** Tells an owner which period is being read, first when the list is mounted. */
export function announceVisible<Period>({ visible }: Pick<PickerList<Period, never>, 'visible'>, announce: (period: Period) => void): void {
  onMounted(() => { announce(visible.value) })
  watch(visible, announce)
}
