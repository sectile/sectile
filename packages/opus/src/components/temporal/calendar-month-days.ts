import type { CalendarMonthValue } from '@sectile/temporal/calendar'
import type { DateValue } from '@sectile/temporal/date-field'
import { defineComponent, h, type Component, type PropType } from 'vue'
import { useTemporalDisplay } from './temporal-display'

/**
 * One month of a list of months: its title and its weeks. It is a component of its own with props that stay the same,
 * so a move of the highlight or another month at the top draws the cells that change and not the months around them.
 */
export const CalendarMonthDays = /* @__PURE__ */ defineComponent({
  props: {
    value: { type: Object as PropType<CalendarMonthValue>, required: true },
    weeks: { type: Array as PropType<readonly (readonly (DateValue | null)[])[]>, required: true },
    cell: { type: Object as PropType<Component>, required: true },
    content: { type: Function as PropType<(name: 'day', text: string) => { default: (state: object) => unknown }>, required: true },
    /** Another number draws the month again, for content that changed without a prop. */
    revision: { type: Number, required: true },
  },
  setup(props) {
    const display = useTemporalDisplay()
    return () => {
      const { revision, content } = props
      return [
        h('div', { class: 'opus-calendar-month-title', 'aria-hidden': true }, display.yearMonth(props.value)),
        ...props.weeks.map((days, index) => h('div', { key: `${revision}-${index}`, role: 'row' }, days.map((value, column) => value
          ? h(props.cell, { key: column, value }, content('day', display.day(value)))
          : h('div', { key: column, role: 'gridcell' })))),
      ]
    }
  },
})
