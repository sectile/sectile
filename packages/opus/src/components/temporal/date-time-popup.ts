import type { DateTimeRange, DateTimeValue } from '@sectile/temporal/date-time-field'
import { formatTimeFieldValue, type TimeFieldFormat, type TimeFieldPrecision, type TimeValue } from '@sectile/temporal/time-field'
import { defineComponent, h, nextTick, shallowRef, Transition, watch, type Component, type PropType, type VNode } from 'vue'
import UIButton from '../button/UIButton.vue'
import { PreviousIcon } from '../shared/icons'
import { useMessages } from '../shared/opus.messages'
import { calendarTimeRecipe } from './calendar.style'
import { useTemporalDisplay } from './temporal-display'
import { temporalMessages } from './temporal.messages'

type Endpoint = 'start' | 'end'

interface DateTimePopupState {
  readonly open: boolean
  readonly sheet: boolean
  readonly value: DateTimeValue | DateTimeRange | null
  readonly time?: TimeValue | null
  readonly startTime?: TimeValue | null
  readonly endTime?: TimeValue | null
}

/** Keeps the columns of time on screen until the popup has left: the picker stops producing them as soon as it closes. */
async function retainColumns(element: Element, done: () => void) {
  element.setAttribute('inert', '')
  await nextTick()
  const popup = element.closest('[data-opus-overlay-positioner][data-state="closed"]:not([hidden])')
  const exitAnimations = popup?.getAnimations?.().filter(animation => animation.effect?.getComputedTiming().endTime !== Infinity) ?? []
  await Promise.allSettled(exitAnimations.map(animation => animation.finished))
  done()
}

/**
 * The popup of a field that chooses days and times. Beside its field it shows the calendar and the columns of time
 * together. A sheet shows one of them at a time, over a button for each time. A range has two times; a single one takes
 * the place of the end.
 */
export function withDateTimePopup(popup: Component, timeChoices: Component): Component {
  return defineComponent({
    inheritAttrs: false,
    props: {
      state: { type: Object as PropType<DateTimePopupState>, required: true },
      range: Boolean,
      format: Object as PropType<TimeFieldFormat>,
      precision: String as PropType<TimeFieldPrecision>,
      hourOnly: Boolean,
    },
    setup(props, { attrs, slots }) {
      const display = useTemporalDisplay()
      const messages = useMessages('temporal', temporalMessages)
      const buttons = shallowRef<HTMLElement>()
      const chosen = shallowRef<Endpoint>()
      /** The time a sheet shows in the place of the calendar. */
      const shownTime = () => props.state.sheet ? chosen.value : undefined
      // A closing sheet keeps its view, so it leaves as it was; the next one starts at the calendar.
      watch(() => props.state.open && props.state.sheet, shown => { if (shown) chosen.value = undefined })

      function showCalendar() {
        buttons.value?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus({ preventScroll: true })
        chosen.value = undefined
      }

      /** Escape leaves the time for the calendar before it closes the sheet. */
      function leaveTime(event: KeyboardEvent) {
        if (event.key !== 'Escape' || !shownTime() || event.defaultPrevented || event.isComposing) return
        event.preventDefault()
        showCalendar()
      }

      function focusColumns({ el }: VNode) {
        if (!shownTime()) return
        const pane = el as HTMLElement
        const first = pane.querySelector<HTMLElement>('[role="listbox"]') ?? pane.querySelector('button')
        first?.focus({ preventScroll: true })
      }

      function describe(endpoint: Endpoint) {
        const { value, time, startTime, endTime } = props.state
        const { time: timeLabel, startTime: startLabel, endTime: endLabel, start, end, datePlaceholder, startDatePlaceholder, endDatePlaceholder } = messages.value
        const date = (value && 'start' in value ? value[endpoint] : value)?.date
        const text = !props.range ? { time, label: timeLabel, name: timeLabel, empty: datePlaceholder }
          : endpoint === 'start' ? { time: startTime, label: startLabel, name: start, empty: startDatePlaceholder }
          : { time: endTime, label: endLabel, name: end, empty: endDatePlaceholder }
        return { ...text, date: date ? display.monthDay(date) : undefined }
      }

      function columns(endpoint: Endpoint) {
        const { state, range, format, precision, hourOnly } = props
        return h(Transition, { css: false, onLeave: retainColumns }, () => {
          if (!state.open || state.sheet && shownTime() !== endpoint) return null
          const { label, date, empty } = describe(endpoint)
          return h('div', { ...calendarTimeRecipe({ endpoint }).root, onVnodeMounted: focusColumns }, [
            state.sheet
              ? h(UIButton, {
                variant: 'ghost', size: 'sm', icon: PreviousIcon, label: date ? `${date}, ${messages.value.chooseDate}` : undefined, onClick: showCalendar,
              }, () => date ?? empty)
              : h('span', { class: 'opus-field-label', 'aria-hidden': true }, label),
            h(timeChoices, { label, endpoint: range ? endpoint : undefined, format, precision, hourOnly }),
          ])
        })
      }

      function timeButton(endpoint: Endpoint) {
        const { time, name } = describe(endpoint)
        const shown = shownTime() === endpoint
        const text = !time ? undefined : props.format ? formatTimeFieldValue(time, props.format) : display.time(time, props.precision)
        return h(UIButton, {
          variant: 'outline', layout: 'spread', block: true, tone: shown ? 'accent' : undefined, 'aria-pressed': shown,
          onClick: () => { if (shown) showCalendar(); else chosen.value = endpoint },
        }, () => [h('span', { class: 'opus-temporal-picker__time-name' }, name), ' ', h('strong', text)])
      }

      return () => h(popup, { ...attrs, 'data-time-view': shownTime(), onKeydown: leaveTime }, () => [
        props.range ? columns('start') : null,
        slots['calendar']?.(),
        columns('end'),
        props.state.sheet
          ? h('div', { ref: buttons, class: 'opus-temporal-picker__times' }, [props.range ? timeButton('start') : null, timeButton('end')]) : null,
        slots['footer']?.(),
      ])
    },
  })
}
