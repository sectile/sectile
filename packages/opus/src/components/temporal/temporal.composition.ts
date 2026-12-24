import { appendFormFieldPath, encodeFormFieldPath } from '@sectile/form/path'
import { inheritFormComponentMetadata, provideFormBoundary } from '@sectile/vue/form-boundary'
import { useTemporalReferenceDate } from '@sectile/vue/temporal/temporal-provider'
import {
  DatePickerCell, DatePickerContent, DatePickerGrid, DatePickerMonthCell, DatePickerMonthList,
  DatePickerClose, DatePickerOverlay, DatePickerPortal,
  DatePickerYearViewTrigger, type DatePickerMonthListExpose, type DatePickerMonthListSlotProps, type DatePickerRootSlotProps,
} from '@sectile/vue/temporal/date-picker'
import { MonthPickerCell } from '@sectile/vue/temporal/month-picker'
import { YearPickerCell } from '@sectile/vue/temporal/year-picker'
import type { CalendarMonthValue, CalendarPolicies } from '@sectile/temporal/calendar'
import { compareDateValues, dateDayOfWeek, type DateRange, type DateValue } from '@sectile/temporal/date-field'
import { formatDateTimeFieldValue, type DateTimeFieldFormat, type DateTimeRange, type DateTimeValue } from '@sectile/temporal/date-time-field'
import { dateTimeCalendarPolicies, type DateTimePickerPolicies } from '@sectile/temporal/date-time-picker'
import type { DateTimeRangePickerPolicies } from '@sectile/temporal/date-time-range-picker'
import type { TimeFieldPrecision, TimeValue } from '@sectile/temporal/time-field'
import { computed, defineComponent, h, mergeProps, nextTick, onBeforeUpdate, shallowRef, Transition, watch, withDirectives, type Component, type PropType } from 'vue'
import { controlFlag, definedProps, hasCustomControlContent, inputStateAttrs } from '../shared/control.attributes'
import { controlSizeProp, type ControlSize } from '../shared/control.style'
import { useMessages } from '../shared/opus.messages'
import UIOpeningIcon from '../shared/UIOpeningIcon.vue'
import { describedLabel, provideCalendarDayLabel, useWeekdayName, withCalendarDayLabel } from './calendar-day'
import type { CalendarCellDescription, CalendarCellProps, CalendarFooterSlotProps, CalendarSlots } from './calendar-slots'
import { calendarListRecipe, calendarStyles, calendarTimeRecipe } from './calendar.style'
import { CalendarMonthDays } from './calendar-month-days'
import { vCalendarPage, type CalendarPage } from './calendar-page.motion'
import { calendarNavigationTarget } from './calendar.navigation'
import UICalendarNavigationButton from './UICalendarNavigationButton.vue'
import UICalendarPeriodHeader from './UICalendarPeriodHeader.vue'
import UIInlineCalendarPeriod from './UIInlineCalendarPeriod.vue'
import UIDateRangePickerValue from './UIDateRangePickerValue.vue'
import UIDateTimeRangePickerValue from './UIDateTimeRangePickerValue.vue'
import { UIDatePickerTrigger } from './temporal.parts'
import { useTemporalDisplay } from './temporal-display'
import { temporalMessages, type TemporalMessages } from './temporal.messages'
import { withAnimatedOverlayPart } from '../overlay/overlay-part.motion'
import { forwardRequestClose } from '../overlay/overlay.events'
import { provideOverlaySheet } from '../overlay/overlay-sheet'
import { overlaySheetParts } from '../overlay/overlay-sheet-parts'

type Value = DateValue | DateRange | DateTimeValue | DateTimeRange | null
type State = Omit<DatePickerRootSlotProps, 'value'> & { value: Value }
type Kind = 'day' | 'month' | 'year' | 'date-time' | 'date-time-range'
type DateTimePolicies = DateTimePickerPolicies | DateTimeRangePickerPolicies

interface CalendarComposition {
  kind?: Kind
  anchor?: Component
  content?: Component
  inputs?: readonly Component[]
  alternateInputs?: readonly [Component] | readonly [Component, Component, Component, Component]
  grid?: Component
  cell?: Component
  monthCell?: Component
  yearCell?: Component
  timePicker?: Component
  timeChoices?: Component
  inlineTime?: 'single' | 'range'
  /** The `data-scope` of the root when it is not the one the kind implies, such as a week calendar's. */
  scope?: string
}

type CalendarTimeProps = {
  timePrecision?: TimeFieldPrecision
  minTime?: TimeValue
  maxTime?: TimeValue
  hourStep?: number
  minuteStep?: number
  secondStep?: number
  millisecondStep?: number
}

export type CalendarTimeModels = CalendarTimeProps & {
  time?: TimeValue | null
  'onUpdate:time'?: (time: TimeValue | null) => void
}

export type RangeCalendarTimeModels = CalendarTimeProps & {
  startTime?: TimeValue | null
  endTime?: TimeValue | null
  'onUpdate:startTime'?: (time: TimeValue | null) => void
  'onUpdate:endTime'?: (time: TimeValue | null) => void
}

export type CalendarPickerOptions = {
  picker?: boolean; portal?: boolean; size?: ControlSize; unmountOnExit?: boolean
  /**
   * Presents the picker as a sheet at the bottom of a narrow screen. The app provider sets that width. A calendar does
   * this unless it is `false`; a time picker does it when it is set.
   */
  sheet?: boolean
}

/** How a day calendar moves between months: one at a time with buttons, or through a list that scrolls. */
export type CalendarPaging = 'page' | 'scroll'

export interface CalendarPagingOption {
  /**
   * How the calendar moves between months. `page` shows one month with previous and next buttons; `scroll` shows the
   * months in a list that scrolls, for a phone and for ranges that cross months. Only days can scroll.
   */
  paging?: CalendarPaging | undefined
}

export type TimeChoiceMode = boolean | 'hour'

export type ComposedCalendarComponent<Root, Extra> = Root extends abstract new (...args: never[]) => infer Instance
  ? Instance extends { $props: infer Props }
    ? new () => Omit<Instance, '$props' | '$slots'> & {
      $props: Omit<Props, 'asChild'> & { name?: string; form?: string } & CalendarCellProps & Extra
      $slots: CalendarSlots
    }
    : Root
  : Root

export type CalendarFormComponent<Root, Extra = object> = Root extends abstract new (...args: never[]) => infer Instance
  ? Instance extends { $props: infer Props }
    ? new () => Instance & { $props: Props & { name?: string; form?: string } & CalendarCellProps & Extra; $slots: CalendarSlots }
    : Root
  : Root

// A picker root renders no element, so what a caller sets on the component goes to the element it draws.
const isElementAttribute = (key: string) => key === 'class' || key === 'style' || key.startsWith('data-') || key.startsWith('aria-')

function elementAttributes(attrs: Readonly<Record<string, unknown>>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(attrs).filter(([key]) => isElementAttribute(key)))
}

function selectedDate(value: Value | undefined): DateValue | undefined {
  if (!value) return
  if ('start' in value) return 'date' in value.start ? value.start.date : value.start
  return 'date' in value ? value.date : value
}

function rangeEnd(value: Value | undefined): DateValue | undefined {
  if (!value || !('end' in value)) return
  return 'date' in value.end ? value.end.date : value.end
}

async function retainTimePane(element: Element, done: () => void) {
  element.setAttribute('inert', '')
  await nextTick()
  const popup = element.closest('[data-opus-overlay-positioner][data-state="closed"]:not([hidden])')
  const exitAnimations = popup?.getAnimations?.().filter(animation => animation.effect?.getComputedTiming().endTime !== Infinity) ?? []
  await Promise.allSettled(exitAnimations.map(animation => animation.finished))
  done()
}

const CalendarTimeControl = /* @__PURE__ */ defineComponent({
  inheritAttrs: false,
  props: { picker: { type: [Object, Function] as PropType<Component>, required: true } },
  setup(props, { attrs }) {
    provideFormBoundary()
    return () => h(props.picker, { ...attrs, inline: true })
  },
})

/** Every calendar picker family shares these parts. A calendar fills its sheet, so nothing is drawn above it. */
export const calendarSheetParts = /* @__PURE__ */ overlaySheetParts(DatePickerOverlay, undefined, DatePickerClose)

export const UIDatePickerCell = /* @__PURE__ */ withCalendarDayLabel(DatePickerCell)

export function withCalendarDefaults<Root extends Component, Extra = object>(root: Root, options: CalendarComposition): CalendarFormComponent<Root, Extra> {
  const { kind = 'day', anchor, content = DatePickerContent, inputs = [], alternateInputs, grid = DatePickerGrid, cell = UIDatePickerCell, monthCell, yearCell, timePicker, timeChoices, inlineTime, scope: rootScope } = options
  const range = inputs.length === 2 && kind !== 'date-time'
  const periodPicker = kind === 'month' || kind === 'year'
  const dateTimePicker = kind === 'date-time' || kind === 'date-time-range'
  const PickerPopup = withAnimatedOverlayPart(content, { sheet: calendarSheetParts })
  return defineComponent({
    inheritAttrs: false,
    ...inheritFormComponentMetadata(root),
    props: {
      name: String,
      form: String,
      id: String,
      startLabel: String,
      endLabel: String,
      time: Object as PropType<TimeValue | null>,
      startTime: Object as PropType<TimeValue | null>,
      endTime: Object as PropType<TimeValue | null>,
      minTime: Object as PropType<TimeValue>,
      maxTime: Object as PropType<TimeValue>,
      hourStep: Number,
      minuteStep: Number,
      secondStep: Number,
      millisecondStep: Number,
      timeChoices: { type: [Boolean, String] as PropType<TimeChoiceMode>, default: true },
      inputLayout: String as PropType<'split' | 'combined' | 'summary'>,
      summaryLayout: String as PropType<'inline' | 'stacked'>,
      portal: { type: Boolean, default: true },
      picker: Boolean,
      sheet: { type: Boolean, default: true },
      unmountOnExit: Boolean,
      size: controlSizeProp,
      policies: Object as PropType<CalendarPolicies | DateTimePolicies>,
      cellDescription: Function as PropType<CalendarCellDescription>,
      paging: String as PropType<CalendarPaging>,
    },
    emits: ['update:open', 'update:highlightedValue', 'update:time', 'update:startTime', 'update:endTime'],
    setup(props, { attrs, slots, emit, expose }) {
      const picker = forwardRequestClose(expose)
      const popupBindings = () => anchor ? { unmountOnExit: props.unmountOnExit } : {}
      const reference = useTemporalReferenceDate()
      const display = useTemporalDisplay()
      const messages = useMessages('temporal', temporalMessages)
      // Navigation stops at the days the owner offers, which a date-time picker's own bounds also narrow.
      const datePolicies = computed(() => dateTimePicker
        ? dateTimeCalendarPolicies((props.policies ?? {}) as DateTimePolicies) : props.policies as CalendarPolicies | undefined)
      const describe: CalendarCellDescription = value => props.cellDescription?.(value)
      provideCalendarDayLabel(display.locale, describe)
      const weekdayName = useWeekdayName(display.locale)
      const trigger = shallowRef<{ $el?: HTMLElement }>()
      const highlight = shallowRef<DateValue>()
      // A boolean from the start: the root reads an undefined `open` as uncontrolled and cannot switch later.
      const localOpen = shallowRef(props.picker && controlFlag(attrs['defaultOpen'] ?? attrs['default-open']) === true)
      const isOpen = () => attrs['open'] === undefined ? localOpen.value : controlFlag(attrs['open'])
      function updateOpen(open: boolean) {
        localOpen.value = open
        emit('update:open', open)
      }

      const sheet = anchor ? provideOverlaySheet({
        wanted: () => props.sheet,
        open: () => hasCustomControlContent(attrs, slots) ? controlFlag(attrs['open']) : props.picker && isOpen(),
        defaultOpen: controlFlag(attrs['defaultOpen'] ?? attrs['default-open']),
      }) : undefined

      watch(() => props.picker, enabled => {
        if (anchor && !slots['default'] && !enabled && isOpen()) updateOpen(false)
      })

      // The shown period follows a value the owner sets, while a pick already moved it and clearing leaves it in place.
      const boundDate = () => selectedDate((attrs['modelValue'] ?? attrs['model-value']) as Value | undefined)
      const sameDate = (first: DateValue | undefined, second: DateValue | undefined) =>
        first === second || Boolean(first && second && compareDateValues(first, second) === 0)
      let shownDate = boundDate()
      let picked: { readonly date: DateValue | undefined } | undefined
      const monthList = shallowRef<DatePickerMonthListExpose>()
      const visibleMonth = shallowRef<CalendarMonthValue>()
      const boundEnd = () => rangeEnd((attrs['modelValue'] ?? attrs['model-value']) as Value | undefined)
      let shownEnd = boundEnd()
      let pickedEnd: DateValue | undefined
      function trackPick(value: Value) {
        picked = { date: selectedDate(value) }
        pickedEnd = rangeEnd(value)
      }
      onBeforeUpdate(() => {
        const date = boundDate(), end = boundEnd()
        // The paged calendar stays at the start of a range; a list goes to the end that changed.
        const movedEnd = monthList.value && sameDate(date, shownDate) && end && !sameDate(end, shownEnd) && !(pickedEnd && sameDate(end, pickedEnd))
        shownEnd = end
        pickedEnd = undefined
        if (movedEnd) highlight.value = end
        if (sameDate(date, shownDate)) return
        if (!date) {
          if (!(attrs['defaultHighlightedValue'] ?? attrs['default-highlighted-value'])) highlight.value ??= shownDate
        } else if (!(picked && sameDate(date, picked.date))) highlight.value = date
        shownDate = date
        picked = undefined
      })

      function selectHighlight(value: DateValue) {
        highlight.value = value
        emit('update:highlightedValue', value)
      }

      function navigate(target: DateValue) {
        const { min, max } = datePolicies.value ?? {}
        const date = min && compareDateValues(target, min) < 0 ? min : max && compareDateValues(target, max) > 0 ? max : target
        selectHighlight(date)
        // The highlight may be there already while the list shows another month.
        monthList.value?.showMonth(date)
      }

      // Without the slot a cell draws its text; with it, the slot also receives that text and the state of the cell.
      const cellContent = (name: 'day' | 'month' | 'year', text: string) => ({
        default: (cellState: object) => slots[name]?.({ ...cellState, text }) ?? text,
      })
      // A list draws its months again only for a slot that changed; one that reads new state follows it by itself.
      let drawnDay = slots['day']
      let dayRevision = 0

      // Weeks, months and years have pages only.
      const scrollsMonths = (state: State) => props.paging === 'scroll' && !periodPicker && !rootScope && state.viewMode === 'month'
      const shownMonth = (state: State) => scrollsMonths(state) && visibleMonth.value || state.view

      function footer(state: State) {
        if (!slots['footer']) return
        const { highlightedValue, viewMode, disabled, readonly } = state, view = shownMonth(state)
        return h('div', calendarStyles(state).footer, [
          slots['footer']({ highlightedValue, view, viewMode, disabled, readonly, navigate: date => { if (!disabled) navigate(date) } } satisfies CalendarFooterSlotProps),
        ])
      }

      function calendar(state: State, labels: TemporalMessages) {
        const choosingYear = kind === 'year'
        const choosingMonth = kind === 'month' || state.viewMode === 'year' && !choosingYear
        const week = !choosingYear && !choosingMonth && state.viewMode === 'week'
        const readonlyRange = inlineTime === 'range' && state.readonly
        const granularity = kind === 'month' || kind === 'year' ? kind : 'day'
        const scope = rootScope ?? (periodPicker ? `${kind}${range ? '-range' : ''}-picker` : inlineTime === 'range' ? 'range-calendar'
          : inlineTime ? 'calendar' : kind === 'day' ? range ? 'date-range' : 'date' : kind)
        const { min, max } = datePolicies.value ?? {}
        const scrolls = scrollsMonths(state)
        const unit = choosingYear ? 'page' : choosingMonth ? 'year' : week ? 'week' : 'month'
        const [previous, next] = choosingYear ? [labels.previousYears, labels.nextYears]
          : choosingMonth ? [labels.previousYear, labels.nextYear]
          : week ? [labels.previousWeek, labels.nextWeek] : [labels.previousMonth, labels.nextMonth]
        const arrow = (direction: -1 | 1, label: string) => h(UICalendarNavigationButton, {
          direction, label, scope, unit,
          target: calendarNavigationTarget(state, granularity, direction, datePolicies.value),
          onNavigate: selectHighlight,
        })
        const row = (key: number, children: ReturnType<typeof h>[]) => h('div', { key, role: 'row' }, children)
        // The first and last supported weeks hold padding days, so the names come from a week in the middle.
        const weekdays = () => h('div', { key: 'weekdays', role: 'row' },
          state.dates[Math.floor(state.dates.length / 2)]?.map(value => {
            const text = display.weekday(value)
            const weekday = dateDayOfWeek(value)
            return h('div', { ...calendarStyles(state).weekday, key: weekday, role: 'columnheader', 'aria-label': weekdayName(value) },
              [slots['weekday']?.({ weekday, text }) ?? text])
          }))
        if (slots['day'] !== drawnDay) {
          drawnDay = slots['day']
          dayRevision++
        }
        const months = () => h(DatePickerMonthList, {
          ref: monthList, ...calendarListRecipe({ cells: 'day' }).root, monthLabel: display.yearMonth,
          'onUpdate:visibleMonth': (month: CalendarMonthValue) => { visibleMonth.value = month },
        }, {
          default: ({ value, weeks }: DatePickerMonthListSlotProps) => h(CalendarMonthDays, { value, weeks, cell, content: cellContent, revision: dayRevision }),
        })
        const firstWeekDay = week ? state.dates[0]?.[0] : undefined
        const page: CalendarPage = choosingYear ? { unit: 'years', index: state.years[0]?.[0]?.year ?? 0 }
          : choosingMonth ? { unit: 'year', index: state.view.year }
          : firstWeekDay ? { unit: 'week', index: Date.UTC(firstWeekDay.year, firstWeekDay.month - 1, firstWeekDay.day) }
          : { unit: 'month', index: state.view.year * 12 + state.view.month }
        const days = () => state.dates.map((values, index) => row(index, values.map(value =>
          h(cell, { key: `${value.year}-${value.month}-${value.day}`, value }, cellContent('day', display.day(value))))))
        const gridNode = () => h(grid, {
          ...calendarStyles(state, { view: choosingYear || kind === 'month' ? undefined : state.viewMode }).grid,
          ...inputStateAttrs(state.disabled, state.readonly),
        }, () =>
          choosingYear ? state.years.map((values, index) => row(index, values.map(value =>
            h(yearCell ?? YearPickerCell,
              { key: value.year, value, 'aria-label': describedLabel(display.year(value), describe({ year: value.year, month: 1, day: 1 })) },
              cellContent('year', display.year(value))))))
            : choosingMonth ? state.months.map((values, index) => row(index, values.map(value =>
              h(monthCell ?? (kind === 'month' ? MonthPickerCell : DatePickerMonthCell), {
                key: value.month, value,
                'aria-label': describedLabel(display.yearMonth(value), kind === 'month' ? describe({ ...value, day: 1 }) : undefined),
              }, cellContent('month', display.month(value))))))
            : [weekdays(), ...(scrolls ? [months()] : days())])
        const cells = () => scrolls ? gridNode() : withDirectives(gridNode(), [[vCalendarPage, page]])

        if (choosingYear) {
          const title = display.yearRange(state.years[0]?.[0], state.years.at(-1)?.at(-1))
          return [h('header', { class: 'opus-calendar-navigation' }, [
            arrow(-1, previous),
            h('strong', { class: 'opus-control-text', 'data-opus-control-size': 'sm' }, title),
            arrow(1, next),
          ]), cells()]
        }

        const { month: monthSlot, year: yearSlot } = slots
        const periodSlots = {
          ...(scrolls ? {} : { previous: () => arrow(-1, previous), next: () => arrow(1, next) }),
          grid: cells,
          ...(yearSlot ? { year: yearSlot } : {}),
        }
        if (week || readonlyRange || scrolls) {
          return h(UIInlineCalendarPeriod, {
            class: 'opus-temporal-picker__calendar',
            highlighted: scrolls ? { ...shownMonth(state), day: 1 } : state.highlightedValue,
            disabled: state.disabled, min, max, week, scroll: scrolls, joined: scrolls && range, onNavigate: navigate, scope,
          }, { ...periodSlots, ...(monthSlot ? { month: monthSlot } : {}) })
        }
        return h(UICalendarPeriodHeader, {
          class: 'opus-temporal-picker__calendar',
          view: state.view, choosingMonth, yearFirst: kind !== 'month', disabled: state.disabled, min, max,
          onSelectYear(year: number) {
            navigate({ year, month: state.view.month, day: 1 })
          },
        }, {
          ...periodSlots,
          default: () => h(DatePickerYearViewTrigger, { class: 'opus-opening-trigger', 'aria-label': `${display.yearMonth(state.view)}, ${labels.chooseMonthYear}` }, () => [
            display.yearMonth(state.view), h(UIOpeningIcon),
          ]),
        })
      }

      function inlineClock(state: State, label: string, value: TimeValue | null, update: (value: TimeValue | null) => void, endpoint?: 'start' | 'end') {
        if (!timePicker) return
        return h('div', calendarTimeRecipe({ endpoint }).root, [
          h('span', { class: 'opus-field-label', 'aria-hidden': true }, label),
          h(CalendarTimeControl, {
            picker: timePicker, label, modelValue: value, disabled: state.disabled, readonly: state.readonly,
            precision: attrs['timePrecision'] ?? attrs['time-precision'] ?? 'minute',
            min: props.minTime, max: props.maxTime,
            hourStep: props.hourStep, minuteStep: props.minuteStep,
            secondStep: props.secondStep, millisecondStep: props.millisecondStep,
            'onUpdate:modelValue': update,
          }),
        ])
      }

      function renderDefault(state: State) {
        const labels = messages.value
        const groupLabel = kind === 'date-time' ? labels.dateTime : kind === 'date-time-range' ? labels.dateTimeRange
          : range ? { day: labels.dateRange, month: labels.monthRange, year: labels.yearRange }[kind]
          : { day: labels.date, month: labels.month, year: labels.year }[kind]
        const triggerLabel = labels.openPicker(String(attrs['label'] ?? groupLabel))
        const granularity = kind === 'month' || kind === 'year' ? kind : 'day'
        const combinedDateTime = kind === 'date-time' && props.inputLayout !== 'split'
        const summary = range && props.inputLayout === 'summary'
        const splitDateTimeRange = kind === 'date-time-range' && !summary
        const canOpen = props.picker && !state.readonly
        const startLabel = props.startLabel ?? (kind === 'date-time-range' ? labels.startDateTime
          : { day: labels.startDate, month: labels.startMonth, year: labels.startYear }[granularity])
        const endLabel = props.endLabel ?? (kind === 'date-time-range' ? labels.endDateTime
          : { day: labels.endDate, month: labels.endMonth, year: labels.endYear }[granularity])
        function renderInput(input: Component, label: string, path: string[] = [], id?: string, date?: DateValue) {
          const name = props.name && path.length ? encodeFormFieldPath(appendFormFieldPath(props.name, path)) : props.name
          const control = h(input, {
            ...definedProps({ name, form: props.form }),
            id,
            hidden: summary || !anchor || undefined,
            'aria-label': label,
          })
          // An always-presented calendar draws no editable summary of its value, so its inputs are only for submission.
          if (!periodPicker || summary || !anchor) return control
          return h('span', { class: 'opus-temporal-period-input' }, [
            control,
            date && h('span', { class: 'opus-temporal-period-input__value', 'aria-hidden': true },
              kind === 'year' ? display.year(date) : display.yearMonth(date)),
          ])
        }
        function renderPickerInputs() {
          if (combinedDateTime && alternateInputs?.[0]) return renderInput(alternateInputs[0], String(attrs['label'] ?? groupLabel), [], props.id)
          if (splitDateTimeRange && alternateInputs?.length === 4) {
            const [startDate, startTime, endDate, endTime] = alternateInputs
            const group = (endpoint: 'start' | 'end', label: string, date: Component, time: Component) =>
              h('div', { role: 'group', 'aria-label': label }, [
                renderInput(date, endpoint === 'start' ? labels.startDate : labels.endDate, [endpoint, 'date'], endpoint === 'start' ? props.id : undefined),
                renderInput(time, endpoint === 'start' ? labels.startTime : labels.endTime, [endpoint, 'time']),
              ])
            return [group('start', startLabel, startDate, startTime), group('end', endLabel, endDate, endTime)]
          }
          return renderInputs()
        }
        const renderInputs = () => inputs.map((input, index) => {
          const segment = kind === 'date-time' ? (index ? 'time' : 'date') : range ? (index ? 'end' : 'start') : undefined
          const label = kind === 'date-time' ? (index ? labels.time : labels.date)
            : range ? (index ? endLabel : startLabel) : String(attrs['label'] ?? groupLabel)
          const date = periodPicker ? state.value as DateValue | DateRange | null : null
          const endpoint = date && 'start' in date ? index ? date.end : date.start : date
          return renderInput(input, label, segment ? [segment] : [], index === 0 ? props.id : undefined, endpoint ?? undefined)
        })
        if (!anchor) {
          const clock = inlineTime === 'single' && props.time !== undefined
            ? inlineClock(state, labels.time, props.time, time => emit('update:time', time)) : undefined
          const start = inlineTime === 'range' && props.startTime !== undefined
            ? inlineClock(state, labels.startTime, props.startTime, time => emit('update:startTime', time), 'start') : undefined
          const end = inlineTime === 'range' && props.endTime !== undefined
            ? inlineClock(state, labels.endTime, props.endTime, time => emit('update:endTime', time), 'end') : undefined
          const hasTime = Boolean(clock || start || end)
          return h(content, mergeProps(calendarStyles(state, { layout: hasTime ? 'inlineTime' : 'date' }).surface, elementAttributes(attrs)), () => [
            ...renderInputs(), calendar(state, labels),
            hasTime ? h('div', { class: 'opus-calendar-with-time__clocks' }, [clock, start, end]) : undefined,
            footer(state),
          ])
        }
        const dateTimeFormat = attrs['format'] as DateTimeFieldFormat | undefined
        const value = !summary ? undefined : kind === 'date-time-range'
          ? h(UIDateTimeRangePickerValue, {
            value: state.value as DateTimeRange | null,
            layout: props.summaryLayout,
            format: dateTimeFormat ? (value: DateTimeValue) => formatDateTimeFieldValue(value, dateTimeFormat) : undefined,
            startPlaceholder: labels.startDateTime, endPlaceholder: labels.endDateTime,
          })
          : h(UIDateRangePickerValue, {
            value: state.value as DateRange | null, granularity,
            startPlaceholder: startLabel, endPlaceholder: endLabel,
          })

        const hasTimePanes = Boolean(timeChoices && props.timeChoices)
        function renderTime(endpoint?: 'start' | 'end') {
          if (!hasTimePanes || !timeChoices) return
          const label = endpoint === 'start' ? labels.startTime : endpoint === 'end' ? labels.endTime : labels.time
          // The picker stops producing live time choices as soon as it closes.
          return h(Transition, { css: false, onLeave: retainTimePane }, () => state.open
            ? h('div', calendarTimeRecipe({ endpoint: endpoint ?? 'end' }).root, [
              h('span', { class: 'opus-field-label', 'aria-hidden': true }, label),
              h(timeChoices, {
                label, endpoint, format: dateTimeFormat?.time, precision: dateTimeFormat?.time.precision ?? attrs['precision'] ?? 'minute',
                hourOnly: props.timeChoices === 'hour',
              }),
            ])
            : null)
        }
        const popup = () => h(PickerPopup, {
          ...calendarStyles(state, {
            layout: hasTimePanes ? range ? 'pickerRangeTime' : 'pickerTime' : 'date', paging: scrollsMonths(state) ? 'scroll' : undefined,
          }).surface,
          'aria-label': groupLabel,
        }, () => [range ? renderTime('start') : undefined, calendar(state, labels), renderTime(range ? 'end' : undefined), footer(state)])
        return [
          h(anchor, mergeProps({ size: props.size }, inputStateAttrs(state.disabled, state.readonly), elementAttributes(attrs)), () => [
            renderPickerInputs(),
            value,
            canOpen && h(UIDatePickerTrigger, { ref: trigger, label: triggerLabel }),
          ]),
          canOpen && (props.portal ? h(DatePickerPortal, null, popup) : popup()),
        ]
      }

      return () => {
        // A calendar is extended through its named slots at every granularity; only a field hands its whole content over.
        if (anchor && !periodPicker && hasCustomControlContent(attrs, slots)) {
          return h(root, mergeProps({
            ...attrs, ref: picker, ...definedProps({ name: props.name, form: props.form }), id: props.id, policies: props.policies, ...popupBindings(),
            'onUpdate:open': updateOpen, 'onUpdate:highlightedValue': selectHighlight,
          }, sheet?.bindings() ?? {}), sheet ? { ...slots, default: sheet.slot(slots['default']) } : slots)
        }
        const { 'highlighted-value': highlighted, ...bindings } = attrs
        for (const key of Object.keys(bindings)) if (isElementAttribute(key)) delete bindings[key]
        if (inlineTime) {
          delete bindings['timePrecision']
          delete bindings['time-precision']
          delete bindings['timePolicies']
          delete bindings['time-policies']
        }
        return h(root, mergeProps({
          ...bindings,
          ref: picker,
          policies: props.policies,
          ...popupBindings(),
          ...(anchor ? { open: props.picker && isOpen(), 'onUpdate:open': updateOpen } : {}),
          asChild: false,
          highlightedValue: bindings['highlightedValue'] ?? highlighted ?? highlight.value ??
            bindings['defaultHighlightedValue'] ?? bindings['default-highlighted-value'] ??
            selectedDate(bindings['modelValue'] as Value | undefined) ?? bindings['referenceDate'] ?? bindings['reference-date'] ?? reference.value,
          'onUpdate:highlightedValue': selectHighlight,
          'onUpdate:modelValue': [trackPick, bindings['onUpdate:modelValue']].flat().filter(Boolean),
        }, sheet?.bindings() ?? {}), { default: sheet?.slot(renderDefault) ?? renderDefault })
      }
    },
  }) as unknown as CalendarFormComponent<Root, Extra>
}
