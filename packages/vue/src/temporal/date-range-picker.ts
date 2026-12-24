import type { DateRangePickerOptions } from '@sectile/dom/temporal/date-range-picker'
import type { DateFieldFormat, DateRange, DateValue } from '@sectile/dom/temporal/date-field'
import {
  PickerAnchor, PickerCell, PickerContent, PickerGrid, PickerMonthCell, PickerPortal, PickerTrigger, createPickerInput, createPickerMove, createPickerViewTrigger, type PickerRootPartComponent,
  createPickerRoot, type PickerCellSlotProps, type PickerMonthCellSlotProps, type PickerPartProps, type PickerPortalProps, type PickerOpenChangeRequestHandler, type PickerPopupRootProps, type PickerRootExpose, type PickerRootSlotProps,
} from './picker.js'
import {
  PickerMonthList, type PickerMonthListComponent, type PickerMonthListExpose, type PickerMonthListProps, type PickerMonthListSlotProps,
} from './internal/picker-months.js'
import { pickerPopup } from './internal/picker-popup.js'
import { dateRangePickerCapability } from './capabilities/date-range-picker.capability.js'
import {
  PickerClose, PickerHandle, PickerOverlay, type PickerContentPartComponent, type RangePickerContentSlotProps, type RangePickerRootSlotProps,
} from './picker.js'
import type { SheetRootSlotProps } from './picker.js'

export interface DateRangePickerRootProps extends PickerPartProps, PickerPopupRootProps {
  readonly format?: DateFieldFormat
  readonly modelValue?: DateRange | null; readonly defaultValue?: DateRange | null
  readonly highlightedValue?: DateValue; readonly defaultHighlightedValue?: DateValue; readonly referenceDate?: DateValue
  readonly defaultView?: PickerRootSlotProps['viewMode']
  readonly disabled?: boolean; readonly?: boolean
  readonly required?: boolean; readonly label?: string; readonly policies?: DateRangePickerOptions['policies']
}
export const DateRangePickerRoot = /* @__PURE__ */ createPickerRoot(dateRangePickerCapability, 'SectileDateRangePickerRoot', { dateFormat: true, popup: pickerPopup })
export interface DateRangePickerRootExpose extends PickerRootExpose {}
export type DateRangePickerOpenChangeRequestHandler = PickerOpenChangeRequestHandler
export type DateRangePickerRootSlotProps = RangePickerRootSlotProps<DateRange | null> & SheetRootSlotProps
export type DateRangePickerContentSlotProps = RangePickerContentSlotProps<DateRange | null>
export type DateRangePickerValueChangeHandler = NonNullable<InstanceType<typeof DateRangePickerRoot>['$props']['onUpdate:modelValue']>
export type DateRangePickerOpenChangeHandler = NonNullable<InstanceType<typeof DateRangePickerRoot>['$props']['onUpdate:open']>
export type DateRangePickerHighlightedValueChangeHandler = NonNullable<InstanceType<typeof DateRangePickerRoot>['$props']['onUpdate:highlightedValue']>
export const DateRangePickerTrigger = PickerTrigger as unknown as PickerRootPartComponent<'date-range'>
export const DateRangePickerAnchor = PickerAnchor as unknown as PickerRootPartComponent<'date-range'>
export const DateRangePickerPortal = PickerPortal
export const DateRangePickerOverlay = PickerOverlay
export const DateRangePickerHandle = PickerHandle
export const DateRangePickerClose = PickerClose
export const DateRangePickerContent = PickerContent as unknown as PickerContentPartComponent<'date-range'>
export const DateRangePickerGrid = PickerGrid as unknown as PickerRootPartComponent<'date-range'>
export const DateRangePickerCell = PickerCell
export const DateRangePickerMonthCell = PickerMonthCell
export const DateRangePickerMonthList: PickerMonthListComponent = PickerMonthList
export type DateRangePickerMonthListProps = PickerMonthListProps
export type DateRangePickerMonthListSlotProps = PickerMonthListSlotProps
export type DateRangePickerMonthListExpose = PickerMonthListExpose
export const DateRangePickerStartInput = /* @__PURE__ */ createPickerInput('start-input', 'SectileDateRangePickerStartInput')
export const DateRangePickerEndInput = /* @__PURE__ */ createPickerInput('end-input', 'SectileDateRangePickerEndInput')
export const DateRangePickerPreviousWeek = /* @__PURE__ */ createPickerMove('week', -1, 'SectileDateRangePickerPreviousWeek') as unknown as PickerRootPartComponent<'date-range'>
export const DateRangePickerNextWeek = /* @__PURE__ */ createPickerMove('week', 1, 'SectileDateRangePickerNextWeek') as unknown as PickerRootPartComponent<'date-range'>
export const DateRangePickerPreviousMonth = /* @__PURE__ */ createPickerMove('month', -1, 'SectileDateRangePickerPreviousMonth') as unknown as PickerRootPartComponent<'date-range'>
export const DateRangePickerNextMonth = /* @__PURE__ */ createPickerMove('month', 1, 'SectileDateRangePickerNextMonth') as unknown as PickerRootPartComponent<'date-range'>
export const DateRangePickerPreviousYear = /* @__PURE__ */ createPickerMove('year', -1, 'SectileDateRangePickerPreviousYear') as unknown as PickerRootPartComponent<'date-range'>
export const DateRangePickerNextYear = /* @__PURE__ */ createPickerMove('year', 1, 'SectileDateRangePickerNextYear') as unknown as PickerRootPartComponent<'date-range'>
export const DateRangePickerWeekViewTrigger = /* @__PURE__ */ createPickerViewTrigger('week', 'SectileDateRangePickerWeekViewTrigger') as unknown as PickerRootPartComponent<'date-range'>
export const DateRangePickerMonthViewTrigger = /* @__PURE__ */ createPickerViewTrigger('month', 'SectileDateRangePickerMonthViewTrigger') as unknown as PickerRootPartComponent<'date-range'>
export const DateRangePickerYearViewTrigger = /* @__PURE__ */ createPickerViewTrigger('year', 'SectileDateRangePickerYearViewTrigger') as unknown as PickerRootPartComponent<'date-range'>
export type { DateRange, DateValue, PickerCellSlotProps as DateRangePickerCellSlotProps, PickerMonthCellSlotProps as DateRangePickerMonthCellSlotProps, PickerPartProps as DateRangePickerPartProps, PickerPortalProps as DateRangePickerPortalProps }
