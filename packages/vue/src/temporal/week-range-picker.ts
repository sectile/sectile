import type { DateRangePickerOptions } from '@sectile/dom/temporal/date-range-picker'
import type { DateRange, DateValue } from '@sectile/dom/temporal/date-field'
import {
  PickerAnchor, PickerCell, PickerContent, PickerGrid, PickerMonthCell, PickerPortal, PickerTrigger, createPickerInput, createPickerMove, createPickerViewTrigger, type PickerRootPartComponent,
  createPickerRoot, type PickerCellSlotProps, type PickerMonthCellSlotProps, type PickerPartProps, type PickerPortalProps, type PickerOpenChangeRequestHandler, type PickerPopupRootProps, type PickerRootExpose, type PickerRootSlotProps,
} from './picker.js'
import { pickerPopup } from './internal/picker-popup.js'
import { weekRangePickerCapability } from './capabilities/week-range-picker.capability.js'
import {
  PickerClose, PickerHandle, PickerOverlay, type PickerContentPartComponent, type RangePickerContentSlotProps, type RangePickerRootSlotProps,
} from './picker.js'
import type { SheetRootSlotProps } from './picker.js'

export interface WeekRangePickerRootProps extends PickerPartProps, PickerPopupRootProps {
  /** The first days of the first and the last selected week; the last week is included whole. */
  readonly modelValue?: DateRange | null; readonly defaultValue?: DateRange | null
  readonly highlightedValue?: DateValue; readonly defaultHighlightedValue?: DateValue; readonly referenceDate?: DateValue
  readonly defaultView?: PickerRootSlotProps['viewMode']
  readonly disabled?: boolean; readonly?: boolean
  readonly required?: boolean; readonly label?: string; readonly policies?: DateRangePickerOptions['policies']
}
export const WeekRangePickerRoot = /* @__PURE__ */ createPickerRoot(weekRangePickerCapability, 'SectileWeekRangePickerRoot', { scope: 'week-range-picker', defaultView: 'month', popup: pickerPopup, weekSelection: true })
export interface WeekRangePickerRootExpose extends PickerRootExpose {}
export type WeekRangePickerOpenChangeRequestHandler = PickerOpenChangeRequestHandler
export type WeekRangePickerRootSlotProps = RangePickerRootSlotProps<DateRange | null> & SheetRootSlotProps
export type WeekRangePickerContentSlotProps = RangePickerContentSlotProps<DateRange | null>
export type WeekRangePickerValueChangeHandler = NonNullable<InstanceType<typeof WeekRangePickerRoot>['$props']['onUpdate:modelValue']>
export type WeekRangePickerOpenChangeHandler = NonNullable<InstanceType<typeof WeekRangePickerRoot>['$props']['onUpdate:open']>
export type WeekRangePickerHighlightedValueChangeHandler = NonNullable<InstanceType<typeof WeekRangePickerRoot>['$props']['onUpdate:highlightedValue']>
export const WeekRangePickerTrigger = PickerTrigger as unknown as PickerRootPartComponent<'date-range'>
export const WeekRangePickerAnchor = PickerAnchor as unknown as PickerRootPartComponent<'date-range'>
export const WeekRangePickerPortal = PickerPortal
export const WeekRangePickerOverlay = PickerOverlay
export const WeekRangePickerHandle = PickerHandle
export const WeekRangePickerClose = PickerClose
export const WeekRangePickerContent = PickerContent as unknown as PickerContentPartComponent<'date-range'>
export const WeekRangePickerGrid = PickerGrid as unknown as PickerRootPartComponent<'date-range'>
export const WeekRangePickerCell = PickerCell
export const WeekRangePickerMonthCell = PickerMonthCell
export const WeekRangePickerStartInput = /* @__PURE__ */ createPickerInput('start-input', 'SectileWeekRangePickerStartInput')
export const WeekRangePickerEndInput = /* @__PURE__ */ createPickerInput('end-input', 'SectileWeekRangePickerEndInput')
export const WeekRangePickerPreviousWeek = /* @__PURE__ */ createPickerMove('week', -1, 'SectileWeekRangePickerPreviousWeek') as unknown as PickerRootPartComponent<'date-range'>
export const WeekRangePickerNextWeek = /* @__PURE__ */ createPickerMove('week', 1, 'SectileWeekRangePickerNextWeek') as unknown as PickerRootPartComponent<'date-range'>
export const WeekRangePickerPreviousMonth = /* @__PURE__ */ createPickerMove('month', -1, 'SectileWeekRangePickerPreviousMonth') as unknown as PickerRootPartComponent<'date-range'>
export const WeekRangePickerNextMonth = /* @__PURE__ */ createPickerMove('month', 1, 'SectileWeekRangePickerNextMonth') as unknown as PickerRootPartComponent<'date-range'>
export const WeekRangePickerPreviousYear = /* @__PURE__ */ createPickerMove('year', -1, 'SectileWeekRangePickerPreviousYear') as unknown as PickerRootPartComponent<'date-range'>
export const WeekRangePickerNextYear = /* @__PURE__ */ createPickerMove('year', 1, 'SectileWeekRangePickerNextYear') as unknown as PickerRootPartComponent<'date-range'>
export const WeekRangePickerMonthViewTrigger = /* @__PURE__ */ createPickerViewTrigger('month', 'SectileWeekRangePickerMonthViewTrigger') as unknown as PickerRootPartComponent<'date-range'>
export const WeekRangePickerYearViewTrigger = /* @__PURE__ */ createPickerViewTrigger('year', 'SectileWeekRangePickerYearViewTrigger') as unknown as PickerRootPartComponent<'date-range'>
export type { DateRange, DateValue, PickerCellSlotProps as WeekRangePickerCellSlotProps, PickerMonthCellSlotProps as WeekRangePickerMonthCellSlotProps, PickerPartProps as WeekRangePickerPartProps, PickerPortalProps as WeekRangePickerPortalProps }
