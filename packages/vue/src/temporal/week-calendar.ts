import type { CalendarPolicies, CalendarViewMode } from '@sectile/dom/temporal/calendar'
import type { DateValue } from '@sectile/dom/temporal/date-field'
import type { DefineSetupFnComponent, SlotsType, VNodeChild } from 'vue'
import {
  PickerCell,
  PickerContent,
  PickerGrid,
  PickerMonthCell,
  createPickerInput,
  createPickerMove,
  createPickerRoot,
  createPickerViewTrigger,
  type PickerRootPartComponent,
  type PickerCellSlotProps,
  type PickerMonthCellSlotProps,
  type PickerPartProps,
  type PickerRootSlotProps,
} from './picker.js'
import { weekPickerCapability } from './capabilities/week-picker.capability.js'

export interface WeekCalendarRootProps {
  /** The first day of the selected week. */
  readonly modelValue?: DateValue | null
  readonly defaultValue?: DateValue | null
  readonly highlightedValue?: DateValue
  readonly defaultHighlightedValue?: DateValue; readonly referenceDate?: DateValue
  readonly defaultView?: CalendarViewMode
  readonly disabled?: boolean
  readonly?: boolean
  readonly required?: boolean
  readonly label?: string
  /** `weekStartsOn` names the weekday a week starts on; `min` and `max` admit every week that overlaps them. */
  readonly policies?: CalendarPolicies
}

export type WeekCalendarRootSlotProps = Omit<PickerRootSlotProps<DateValue | null>, 'open' | 'years'>

/** An always-presented day calendar that selects whole weeks; its value is the first day of the week. */
export const WeekCalendarRoot = /* @__PURE__ */ createPickerRoot(weekPickerCapability, 'SectileWeekCalendarRoot', {
  scope: 'week-calendar',
  defaultOpen: true,
  defaultView: 'month',
  inline: true,
  weekSelection: true,
}) as unknown as DefineSetupFnComponent<WeekCalendarRootProps, {
  'update:modelValue': (value: DateValue | null) => boolean
  'update:highlightedValue': (value: DateValue) => boolean
}, SlotsType<{ default: (props: WeekCalendarRootSlotProps) => VNodeChild }>>
export type WeekCalendarValueChangeHandler = NonNullable<InstanceType<typeof WeekCalendarRoot>['$props']['onUpdate:modelValue']>
export type WeekCalendarHighlightedValueChangeHandler = NonNullable<InstanceType<typeof WeekCalendarRoot>['$props']['onUpdate:highlightedValue']>
export const WeekCalendarContent = PickerContent as unknown as PickerRootPartComponent<'date'>
export const WeekCalendarGrid = PickerGrid as unknown as PickerRootPartComponent<'date'>
export const WeekCalendarCell = PickerCell
export const WeekCalendarMonthCell = PickerMonthCell
export const WeekCalendarInput = /* @__PURE__ */ createPickerInput('input', 'SectileWeekCalendarInput', 'hidden')
export const WeekCalendarPreviousWeek = /* @__PURE__ */ createPickerMove('week', -1, 'SectileWeekCalendarPreviousWeek') as unknown as PickerRootPartComponent<'date'>
export const WeekCalendarNextWeek = /* @__PURE__ */ createPickerMove('week', 1, 'SectileWeekCalendarNextWeek') as unknown as PickerRootPartComponent<'date'>
export const WeekCalendarPreviousMonth = /* @__PURE__ */ createPickerMove('month', -1, 'SectileWeekCalendarPreviousMonth') as unknown as PickerRootPartComponent<'date'>
export const WeekCalendarNextMonth = /* @__PURE__ */ createPickerMove('month', 1, 'SectileWeekCalendarNextMonth') as unknown as PickerRootPartComponent<'date'>
export const WeekCalendarPreviousYear = /* @__PURE__ */ createPickerMove('year', -1, 'SectileWeekCalendarPreviousYear') as unknown as PickerRootPartComponent<'date'>
export const WeekCalendarNextYear = /* @__PURE__ */ createPickerMove('year', 1, 'SectileWeekCalendarNextYear') as unknown as PickerRootPartComponent<'date'>
export const WeekCalendarMonthViewTrigger = /* @__PURE__ */ createPickerViewTrigger('month', 'SectileWeekCalendarMonthViewTrigger') as unknown as PickerRootPartComponent<'date'>
export const WeekCalendarYearViewTrigger = /* @__PURE__ */ createPickerViewTrigger('year', 'SectileWeekCalendarYearViewTrigger') as unknown as PickerRootPartComponent<'date'>

export type {
  CalendarPolicies,
  CalendarViewMode,
  DateValue,
  PickerCellSlotProps as WeekCalendarCellSlotProps,
  PickerMonthCellSlotProps as WeekCalendarMonthCellSlotProps,
  PickerPartProps as WeekCalendarPartProps,
}
