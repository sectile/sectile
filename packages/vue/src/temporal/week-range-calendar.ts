import type { DateRangePickerOptions } from '@sectile/dom/temporal/date-range-picker'
import type { DateRange, DateValue } from '@sectile/dom/temporal/date-field'
import {
  PickerCell, PickerMonthCell, PickerContent, PickerGrid, createPickerInput, createPickerMove, createPickerRoot, createPickerViewTrigger, type PickerRootPartComponent,
  type PickerCellSlotProps, type PickerMonthCellSlotProps, type PickerPartProps, type PickerRootSlotProps,
} from './picker.js'
import { weekRangePickerCapability } from './capabilities/week-range-picker.capability.js'
import type { PickerContentPartComponent, RangePickerContentSlotProps, RangePickerRootSlotProps } from './picker.js'

export interface WeekRangeCalendarRootProps extends PickerPartProps {
  /** The first days of the first and the last selected week; the last week is included whole. */
  readonly modelValue?: DateRange | null
  readonly defaultValue?: DateRange | null
  readonly highlightedValue?: DateValue
  readonly defaultHighlightedValue?: DateValue; readonly referenceDate?: DateValue
  readonly defaultView?: PickerRootSlotProps['viewMode']
  readonly disabled?: boolean
  readonly?: boolean
  readonly required?: boolean
  readonly label?: string
  readonly policies?: DateRangePickerOptions['policies']
}

/** An always-presented day calendar that selects a range of whole weeks. */
export const WeekRangeCalendarRoot = /* @__PURE__ */ createPickerRoot(weekRangePickerCapability, 'SectileWeekRangeCalendarRoot', {
  scope: 'week-range-calendar',
  defaultOpen: true,
  defaultView: 'month',
  inline: true,
  weekSelection: true,
})
export type WeekRangeCalendarRootSlotProps = RangePickerRootSlotProps<DateRange | null>
export type WeekRangeCalendarContentSlotProps = RangePickerContentSlotProps<DateRange | null>
export type WeekRangeCalendarValueChangeHandler = NonNullable<InstanceType<typeof WeekRangeCalendarRoot>['$props']['onUpdate:modelValue']>
export type WeekRangeCalendarHighlightedValueChangeHandler = NonNullable<InstanceType<typeof WeekRangeCalendarRoot>['$props']['onUpdate:highlightedValue']>
export const WeekRangeCalendarContent = PickerContent as unknown as PickerContentPartComponent<'date-range'>
export const WeekRangeCalendarGrid = PickerGrid as unknown as PickerRootPartComponent<'date-range'>
export const WeekRangeCalendarCell = PickerCell
export const WeekRangeCalendarMonthCell = PickerMonthCell
export const WeekRangeCalendarStartInput = /* @__PURE__ */ createPickerInput('start-input', 'SectileWeekRangeCalendarStartInput', 'hidden')
export const WeekRangeCalendarEndInput = /* @__PURE__ */ createPickerInput('end-input', 'SectileWeekRangeCalendarEndInput', 'hidden')
export const WeekRangeCalendarPreviousWeek = /* @__PURE__ */ createPickerMove('week', -1, 'SectileWeekRangeCalendarPreviousWeek') as unknown as PickerRootPartComponent<'date-range'>
export const WeekRangeCalendarNextWeek = /* @__PURE__ */ createPickerMove('week', 1, 'SectileWeekRangeCalendarNextWeek') as unknown as PickerRootPartComponent<'date-range'>
export const WeekRangeCalendarPreviousMonth = /* @__PURE__ */ createPickerMove('month', -1, 'SectileWeekRangeCalendarPreviousMonth') as unknown as PickerRootPartComponent<'date-range'>
export const WeekRangeCalendarNextMonth = /* @__PURE__ */ createPickerMove('month', 1, 'SectileWeekRangeCalendarNextMonth') as unknown as PickerRootPartComponent<'date-range'>
export const WeekRangeCalendarPreviousYear = /* @__PURE__ */ createPickerMove('year', -1, 'SectileWeekRangeCalendarPreviousYear') as unknown as PickerRootPartComponent<'date-range'>
export const WeekRangeCalendarNextYear = /* @__PURE__ */ createPickerMove('year', 1, 'SectileWeekRangeCalendarNextYear') as unknown as PickerRootPartComponent<'date-range'>
export const WeekRangeCalendarMonthViewTrigger = /* @__PURE__ */ createPickerViewTrigger('month', 'SectileWeekRangeCalendarMonthViewTrigger') as unknown as PickerRootPartComponent<'date-range'>
export const WeekRangeCalendarYearViewTrigger = /* @__PURE__ */ createPickerViewTrigger('year', 'SectileWeekRangeCalendarYearViewTrigger') as unknown as PickerRootPartComponent<'date-range'>

export type {
  DateRange,
  DateValue,
  PickerCellSlotProps as WeekRangeCalendarCellSlotProps,
  PickerMonthCellSlotProps as WeekRangeCalendarMonthCellSlotProps,
  PickerPartProps as WeekRangeCalendarPartProps,
}
