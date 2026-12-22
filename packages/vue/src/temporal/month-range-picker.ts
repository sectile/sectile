import type { DateRangePickerOptions } from '@sectile/dom/temporal/date-range-picker'
import type { DateRange, DateValue } from '@sectile/dom/temporal/date-field'
import {
  PickerAnchor, PickerContent, PickerGrid, PickerPortal, PickerTrigger, createPickerInput, createPickerMonthCell, createPickerMove, type PickerRootPartComponent,
  createPickerRoot, type PickerMonthCellSlotProps, type PickerPartProps, type PickerPortalProps, type PickerOpenChangeRequestHandler, type PickerPopupRootProps, type PickerRootExpose, type PickerRootSlotProps,
} from './picker.js'
import { pickerPopup } from './internal/picker-popup.js'
import { monthRangePickerCapability } from './capabilities/month-range-picker.capability.js'
import {
  PickerClose, PickerHandle, PickerOverlay, type PickerContentPartComponent, type RangePickerContentSlotProps, type RangePickerRootSlotProps,
} from './picker.js'
import type { SheetRootSlotProps } from './picker.js'

export interface MonthRangePickerRootProps extends PickerPartProps, PickerPopupRootProps {
  readonly modelValue?: DateRange | null
  readonly defaultValue?: DateRange | null
  readonly highlightedValue?: DateValue
  readonly defaultHighlightedValue?: DateValue; readonly referenceDate?: DateValue
  readonly defaultView?: PickerRootSlotProps['viewMode']
  /** Presents the grid in flow, without a trigger or popup. Read once, when the picker is created. */
  readonly inline?: boolean
  readonly disabled?: boolean
  readonly?: boolean
  readonly required?: boolean
  readonly label?: string
  readonly policies?: DateRangePickerOptions['policies']
}

export const MonthRangePickerRoot = /* @__PURE__ */ createPickerRoot(monthRangePickerCapability, 'SectileMonthRangePickerRoot', { scope: 'month-range-picker', granularity: 'month', defaultView: 'year', popup: pickerPopup, inlinable: true })
export interface MonthRangePickerRootExpose extends PickerRootExpose {}
export type MonthRangePickerOpenChangeRequestHandler = PickerOpenChangeRequestHandler
export type MonthRangePickerRootSlotProps = RangePickerRootSlotProps<DateRange | null> & SheetRootSlotProps
export type MonthRangePickerContentSlotProps = RangePickerContentSlotProps<DateRange | null>
export type MonthRangePickerValueChangeHandler = NonNullable<InstanceType<typeof MonthRangePickerRoot>['$props']['onUpdate:modelValue']>
export type MonthRangePickerOpenChangeHandler = NonNullable<InstanceType<typeof MonthRangePickerRoot>['$props']['onUpdate:open']>
export type MonthRangePickerHighlightedValueChangeHandler = NonNullable<InstanceType<typeof MonthRangePickerRoot>['$props']['onUpdate:highlightedValue']>
export const MonthRangePickerTrigger = PickerTrigger as unknown as PickerRootPartComponent<'date-range'>
export const MonthRangePickerAnchor = PickerAnchor as unknown as PickerRootPartComponent<'date-range'>
export const MonthRangePickerPortal = PickerPortal
export const MonthRangePickerOverlay = PickerOverlay
export const MonthRangePickerHandle = PickerHandle
export const MonthRangePickerClose = PickerClose
export const MonthRangePickerContent = PickerContent as unknown as PickerContentPartComponent<'date-range'>
export const MonthRangePickerGrid = PickerGrid as unknown as PickerRootPartComponent<'date-range'>
export const MonthRangePickerCell = /* @__PURE__ */ createPickerMonthCell('cell', 'SectileMonthRangePickerCell')
export const MonthRangePickerStartInput = /* @__PURE__ */ createPickerInput('start-input', 'SectileMonthRangePickerStartInput')
export const MonthRangePickerEndInput = /* @__PURE__ */ createPickerInput('end-input', 'SectileMonthRangePickerEndInput')
export const MonthRangePickerPreviousYear = /* @__PURE__ */ createPickerMove('year', -1, 'SectileMonthRangePickerPreviousYear') as unknown as PickerRootPartComponent<'date-range'>
export const MonthRangePickerNextYear = /* @__PURE__ */ createPickerMove('year', 1, 'SectileMonthRangePickerNextYear') as unknown as PickerRootPartComponent<'date-range'>

export type { MonthRangePickerValue } from '@sectile/temporal/month-range-picker'
export type { MonthPickerValue } from '@sectile/temporal/month-picker'
export type {
  PickerMonthCellSlotProps as MonthRangePickerCellSlotProps,
  PickerPartProps as MonthRangePickerPartProps,
  PickerPortalProps as MonthRangePickerPortalProps,
}
