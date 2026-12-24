import { defineComponent, type DefineSetupFnComponent, type PropType, type SlotsType, type VNodeChild } from 'vue'
import type { CalendarMonthValue } from '@sectile/dom/temporal/calendar'
import { createCalendarYear, createCalendarYearList } from '@sectile/temporal/calendar'
import { createYearPickerPage, createYearPickerPageList } from '@sectile/temporal/year-picker'
import type { PickerYearValue, usePickerMonthRoot } from '../picker.js'
import { announceVisible, usePickerList } from './picker-list.js'

export interface PickerYearListProps {
  /** The accessible name of a year in the locale of the page. */
  readonly yearLabel?: (value: PickerYearValue) => string
}
export interface PickerYearListSlotProps {
  readonly value: PickerYearValue
  /** The months of the year in rows of three. */
  readonly months: readonly (readonly CalendarMonthValue[])[]
}
export interface PickerYearListExpose {
  /** Puts a year at the top, also when one of its months is highlighted already. With a month, that month is in view as well. */
  showYear(value: PickerYearValue & { readonly month?: number }): void
}
export type PickerYearListComponent = DefineSetupFnComponent<PickerYearListProps, {
  /** The year at the top while the list scrolls. */
  'update:visibleYear': (value: PickerYearValue) => boolean
}, SlotsType<{ default: (props: PickerYearListSlotProps) => VNodeChild }>>

export interface PickerYearPagesSlotProps {
  /** Twelve years in rows of four. Years outside the bounds are included and disabled. */
  readonly years: readonly (readonly PickerYearValue[])[]
}
export interface PickerYearPagesExpose {
  /** Puts the page of a year in the middle, or the year in view when the list is lower than a page. */
  showYear(value: PickerYearValue): void
}
export type PickerYearPagesComponent = DefineSetupFnComponent<{}, {}, SlotsType<{ default: (props: PickerYearPagesSlotProps) => VNodeChild }>>

const boundsOf = (root: ReturnType<typeof usePickerMonthRoot>) => {
  const { min, max } = root.policies() ?? {}
  return { ...(min === undefined ? {} : { min }), ...(max === undefined ? {} : { max }) }
}

/** The months of a month picker in one scrolled list, year after year. */
export const PickerYearList = /* @__PURE__ */ defineComponent({
  name: 'SectilePickerYearList', inheritAttrs: false,
  props: { yearLabel: { type: Function as PropType<(value: PickerYearValue) => string>, default: undefined } },
  emits: { 'update:visibleYear': (_value: PickerYearValue): boolean => true },
  slots: Object as SlotsType<{ default: (props: PickerYearListSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, expose, slots }) {
    const list = usePickerList<PickerYearValue, PickerYearListSlotProps>('PickerYearList', {
      parts: ['year-list', 'year'], titled: true,
      create: (around, root) => createCalendarYearList({ around, ...boundsOf(root) }),
      group: value => ({ value, months: createCalendarYear(value.year) }),
    })
    expose({ showYear: list.show } satisfies PickerYearListExpose)
    announceVisible(list, value => { emit('update:visibleYear', value) })
    return (): VNodeChild => list.render({ attrs, label: props.yearLabel, slot: slots['default'] })
  },
}) as unknown as PickerYearListComponent

/** The years of a year picker in one scrolled list, in the columns of its pages so that arrow keys keep their direction. */
export const PickerYearPages = /* @__PURE__ */ defineComponent({
  name: 'SectilePickerYearPages', inheritAttrs: false,
  slots: Object as SlotsType<{ default: (props: PickerYearPagesSlotProps) => VNodeChild }>,
  setup(_props, { attrs, expose, slots }) {
    const list = usePickerList<PickerYearValue, PickerYearPagesSlotProps>('PickerYearPages', {
      parts: ['year-list', 'year-page'], titled: false,
      create: (around, root) => createYearPickerPageList({ around, ...boundsOf(root), referenceYear: root.state.value.years[0]![0]!.year + 6 }),
      group: ({ year }) => ({ years: createYearPickerPage(year) }),
    })
    expose({ showYear: list.show } satisfies PickerYearPagesExpose)
    return (): VNodeChild => list.render({ attrs, slot: slots['default'] })
  },
}) as unknown as PickerYearPagesComponent
