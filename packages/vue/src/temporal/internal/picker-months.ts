import {
  computed, defineComponent, h, mergeProps, nextTick, onBeforeUnmount, onMounted, provide, shallowRef, useTemplateRef, watch,
  type CSSProperties, type DefineSetupFnComponent, type PropType, type SlotsType, type VNodeChild,
} from 'vue'
import {
  createCalendarMonthScroll, type CalendarMonthList, type CalendarMonthScroll, type CalendarMonthScrollRange, type CalendarMonthValue,
} from '@sectile/dom/temporal/calendar'
import { formatDateValue, type DateValue } from '@sectile/dom/temporal/date-field'
import { createCalendarMonthList, createCalendarMonthWeeks } from '@sectile/temporal/calendar'
import { monthListKey, usePickerMonthRoot } from '../picker.js'

export interface PickerMonthListProps {
  /** The accessible name of a month, such as its year and month in the locale of the page. */
  readonly monthLabel?: (value: CalendarMonthValue) => string
}
export interface PickerMonthListSlotProps {
  readonly value: CalendarMonthValue
  /** The 4 to 6 weeks of the month. `null` stands for a day of a neighboring month and is drawn as an empty grid cell. */
  readonly weeks: readonly (readonly (DateValue | null)[])[]
}
export interface PickerMonthListExpose {
  /** Puts a month at the top, also when its day is highlighted already. */
  showMonth(value: CalendarMonthValue): void
}

interface Month extends PickerMonthListSlotProps { readonly index: number }

const week = 'var(--sectile-calendar-week-size, 2.5rem)', title = 'var(--sectile-calendar-title-size, 2.5rem)'
/** Lengths are left to CSS, so a change of width lays the list out again without another render. */
const extent = (weeks: number, titles: number): string => `calc(${weeks} * ${week} + ${titles} * ${title})`
/** The probes are this many weeks and titles high, because the browser rounds a length and a long list multiplies the error. */
const scale = 4096

export type PickerMonthListComponent = DefineSetupFnComponent<PickerMonthListProps, {
  /** The month at the top while the list scrolls. */
  'update:visibleMonth': (value: CalendarMonthValue) => boolean
}, SlotsType<{ default: (props: PickerMonthListSlotProps) => VNodeChild }>>

/**
 * A scrolled list of months inside the grid of a day calendar. It renders the months in view, one on each side and the
 * month of the highlighted day, so the tab stop of the grid is always there. The height of a week and of a month title
 * come from `--sectile-calendar-week-size` and `--sectile-calendar-title-size`.
 */
export const PickerMonthList = /* @__PURE__ */ defineComponent({
  name: 'SectilePickerMonthList', inheritAttrs: false,
  props: { monthLabel: { type: Function as PropType<(value: CalendarMonthValue) => string>, default: undefined } },
  emits: { 'update:visibleMonth': (_value: CalendarMonthValue): boolean => true },
  slots: Object as SlotsType<{ default: (props: PickerMonthListSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, expose, slots }) {
    const root = usePickerMonthRoot('PickerMonthList')
    provide(monthListKey, true)
    const scroller = useTemplateRef<HTMLElement>('scroller')
    const weekProbe = useTemplateRef<HTMLElement>('week'), titleProbe = useTemplateRef<HTMLElement>('title')
    const monthsAround = (around: CalendarMonthValue): CalendarMonthList => {
      const { min, max, weekStartsOn } = root.policies() ?? {}
      return createCalendarMonthList({
        around, ...(min === undefined ? {} : { min }), ...(max === undefined ? {} : { max }), ...(weekStartsOn === undefined ? {} : { weekStartsOn }),
      })
    }
    const firstRange = ({ around, size }: CalendarMonthList): CalendarMonthScrollRange => ({ first: around, last: Math.min(around + 2, size - 1), top: around })
    const months = shallowRef(monthsAround(root.state.value.highlightedValue))
    const range = shallowRef(firstRange(months.value))
    // Until it is mounted the list starts at its first month, so that a server render shows it without a scroll position.
    const mounted = shallowRef(false)
    const opened = shallowRef(root.state.value.open)
    let previousList: CalendarMonthList | undefined
    const rendered = computed<readonly Month[]>(previous => {
      const list = months.value, { first, last } = range.value, { weekStartsOn } = root.policies() ?? {}
      const highlighted = list.indexOf(root.state.value.highlightedValue)
      const indices = Array.from({ length: last - first + 1 }, (_entry, offset) => first + offset)
      if (highlighted >= 0 && highlighted < first) indices.unshift(highlighted)
      else if (highlighted > last) indices.push(highlighted)
      const known = previousList === list ? previous : undefined
      previousList = list
      const next = indices.map(index => {
        const value = list.at(index)
        return known?.find(month => month.index === index) ?? { index, value, weeks: createCalendarMonthWeeks(value, weekStartsOn) }
      })
      return known?.length === next.length && next.every((month, index) => month === known[index]) ? known : next
    })
    let scroll: CalendarMonthScroll | undefined
    const replace = (around: CalendarMonthValue): void => {
      months.value = monthsAround(around)
      range.value = firstRange(months.value)
      void nextTick(() => { scroll?.setMonths(months.value) })
    }
    const showMonth = (value: CalendarMonthValue): void => {
      const index = months.value.indexOf(value)
      if (index < 0) replace(value)
      else scroll?.showMonth(index)
    }
    expose({ showMonth } satisfies PickerMonthListExpose)
    const visibleMonth = (): CalendarMonthValue => months.value.at(range.value.top)
    watch(() => root.state.value.highlightedValue, value => { if (months.value.indexOf(value) < 0) replace(value) })
    watch(() => {
      const { min, max, weekStartsOn } = root.policies() ?? {}
      return [min && formatDateValue(min), max && formatDateValue(max), weekStartsOn].join()
    }, () => { replace(visibleMonth()) })
    // Focus that moves inside the grid brings its day into view itself. Every other change of month is shown here.
    watch(() => root.state.value.highlightedValue, value => {
      const index = months.value.indexOf(value)
      if (index >= 0 && !root.gridHasFocus() && scroll !== undefined && !scroll.isVisible(index)) scroll.showMonth(index)
    }, { flush: 'post' })
    watch(() => root.state.value.open, open => {
      if (!open) return
      opened.value = true
      showMonth(root.state.value.highlightedValue)
    }, { flush: 'post' })
    watch(scroller, (element, _previous, onCleanup) => {
      if (element === null || weekProbe.value === null || titleProbe.value === null) return
      mounted.value = true
      const { top } = range.value
      const connection = scroll = createCalendarMonthScroll({
        scroller: element, week: weekProbe.value, title: titleProbe.value, scale, months: months.value, month: top,
        onChange: next => { range.value = next },
      })
      onCleanup(() => { connection.disconnect(); scroll = undefined })
    }, { flush: 'post' })
    let announced: CalendarMonthValue | undefined
    const announce = (): void => {
      const month = visibleMonth()
      if (announced?.year === month.year && announced.month === month.month) return
      announced = month
      emit('update:visibleMonth', month)
    }
    onMounted(announce)
    watch([range, months], announce)
    onBeforeUnmount(() => { scroll?.disconnect(); scroll = undefined })
    return (): VNodeChild => {
      if (!opened.value) return null
      const list = months.value, origin = mounted.value ? 0 : list.around, end = mounted.value ? list.size : range.value.last + 1
      const before = list.weeksBefore(origin)
      return h('div', mergeProps(attrs, {
        ref: 'scroller', tabindex: -1, 'data-scope': root.scope, 'data-part': 'month-list',
        style: { position: 'relative', overflowX: 'clip', overflowY: 'auto', overflowAnchor: 'none' } satisfies CSSProperties,
      }), [
        h('div', { 'aria-hidden': 'true', style: { position: 'absolute', inlineSize: 0, blockSize: 0, overflow: 'hidden', visibility: 'hidden' } satisfies CSSProperties }, [
          h('div', { ref: 'week', style: { blockSize: extent(scale, 0) } satisfies CSSProperties }),
          h('div', { ref: 'title', style: { blockSize: extent(0, scale) } satisfies CSSProperties }),
        ]),
        h('div', { style: { position: 'relative', blockSize: extent(list.weeksBefore(end) - before, end - origin) } satisfies CSSProperties },
          rendered.value.map(({ index, value, weeks }) => h('div', {
            key: index, role: 'rowgroup', 'aria-label': props.monthLabel?.(value), 'data-scope': root.scope, 'data-part': 'month',
            style: {
              position: 'absolute', insetInline: 0,
              insetBlockStart: extent(list.weeksBefore(index) - before, index - origin), blockSize: extent(weeks.length, 1),
            } satisfies CSSProperties,
          }, [slots['default']?.({ value, weeks })]))),
      ])
    }
  },
}) as unknown as PickerMonthListComponent
