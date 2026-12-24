import { defineComponent, type DefineSetupFnComponent, type PropType, type SlotsType, type VNodeChild } from 'vue'
import type { CalendarMonthValue } from '@sectile/dom/temporal/calendar'
import type { DateValue } from '@sectile/dom/temporal/date-field'
import { createCalendarMonthList, createCalendarMonthWeeks } from '@sectile/temporal/calendar'
import { announceVisible, usePickerList } from './picker-list.js'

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
  /** Puts a month at the top, also when its day is highlighted already. With a day, that day is in view as well. */
  showMonth(value: CalendarMonthValue & { readonly day?: number }): void
}

export type PickerMonthListComponent = DefineSetupFnComponent<PickerMonthListProps, {
  /** The month at the top while the list scrolls. */
  'update:visibleMonth': (value: CalendarMonthValue) => boolean
}, SlotsType<{ default: (props: PickerMonthListSlotProps) => VNodeChild }>>

/** The months of a day calendar in one scrolled list. */
export const PickerMonthList = /* @__PURE__ */ defineComponent({
  name: 'SectilePickerMonthList', inheritAttrs: false,
  props: { monthLabel: { type: Function as PropType<(value: CalendarMonthValue) => string>, default: undefined } },
  emits: { 'update:visibleMonth': (_value: CalendarMonthValue): boolean => true },
  slots: Object as SlotsType<{ default: (props: PickerMonthListSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, expose, slots }) {
    const list = usePickerList<CalendarMonthValue, PickerMonthListSlotProps>('PickerMonthList', {
      parts: ['month-list', 'month'], titled: true,
      create: (around, root) => {
        const { min, max, weekStartsOn } = root.policies() ?? {}
        return createCalendarMonthList({
          around, ...(min === undefined ? {} : { min }), ...(max === undefined ? {} : { max }), ...(weekStartsOn === undefined ? {} : { weekStartsOn }),
        })
      },
      group: (value, root) => ({ value, weeks: createCalendarMonthWeeks(value, root.policies()?.weekStartsOn) }),
    })
    expose({ showMonth: list.show } satisfies PickerMonthListExpose)
    announceVisible(list, value => { emit('update:visibleMonth', value) })
    return (): VNodeChild => list.render({ attrs, label: props.monthLabel, slot: slots['default'] })
  },
}) as unknown as PickerMonthListComponent
