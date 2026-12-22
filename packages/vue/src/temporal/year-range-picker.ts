import type { DateRangePickerOptions } from '@sectile/dom/temporal/date-range-picker'
import type { DateRange, DateValue } from '@sectile/dom/temporal/date-field'
import {
  PickerAnchor, PickerContent, PickerGrid, PickerPortal, PickerTrigger, createPickerInput, createPickerMove, createPickerYearCell, type PickerRootPartComponent,
  createPickerRoot, type PickerPartProps, type PickerPortalProps, type PickerOpenChangeRequestHandler, type PickerPopupRootProps, type PickerRootExpose, type PickerRootSlotProps, type PickerYearCellSlotProps,
} from './picker.js'
import { pickerPopup } from './internal/picker-popup.js'
import { yearRangePickerCapability } from './capabilities/year-range-picker.capability.js'
import {
  PickerClose, PickerHandle, PickerOverlay, type PickerContentPartComponent, type RangePickerContentSlotProps, type RangePickerRootSlotProps,
} from './picker.js'
import type { SheetRootSlotProps } from './picker.js'

export interface YearRangePickerRootProps extends PickerPartProps, PickerPopupRootProps {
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

export const YearRangePickerRoot = /* @__PURE__ */ createPickerRoot(yearRangePickerCapability, 'SectileYearRangePickerRoot', { scope: 'year-range-picker', granularity: 'year', defaultView: 'year', popup: pickerPopup, inlinable: true })
export interface YearRangePickerRootExpose extends PickerRootExpose {}
export type YearRangePickerOpenChangeRequestHandler = PickerOpenChangeRequestHandler
export type YearRangePickerRootSlotProps = RangePickerRootSlotProps<DateRange | null> & SheetRootSlotProps
export type YearRangePickerContentSlotProps = RangePickerContentSlotProps<DateRange | null>
export type YearRangePickerValueChangeHandler = NonNullable<InstanceType<typeof YearRangePickerRoot>['$props']['onUpdate:modelValue']>
export type YearRangePickerOpenChangeHandler = NonNullable<InstanceType<typeof YearRangePickerRoot>['$props']['onUpdate:open']>
export type YearRangePickerHighlightedValueChangeHandler = NonNullable<InstanceType<typeof YearRangePickerRoot>['$props']['onUpdate:highlightedValue']>
export const YearRangePickerTrigger = PickerTrigger as unknown as PickerRootPartComponent<'date-range'>
export const YearRangePickerAnchor = PickerAnchor as unknown as PickerRootPartComponent<'date-range'>
export const YearRangePickerPortal = PickerPortal
export const YearRangePickerOverlay = PickerOverlay
export const YearRangePickerHandle = PickerHandle
export const YearRangePickerClose = PickerClose
export const YearRangePickerContent = PickerContent as unknown as PickerContentPartComponent<'date-range'>
export const YearRangePickerGrid = PickerGrid as unknown as PickerRootPartComponent<'date-range'>
export const YearRangePickerCell = /* @__PURE__ */ createPickerYearCell('cell', 'SectileYearRangePickerCell')
export const YearRangePickerStartInput = /* @__PURE__ */ createPickerInput('start-input', 'SectileYearRangePickerStartInput')
export const YearRangePickerEndInput = /* @__PURE__ */ createPickerInput('end-input', 'SectileYearRangePickerEndInput')
export const YearRangePickerPreviousPage = /* @__PURE__ */ createPickerMove('year', -1, 'SectileYearRangePickerPreviousPage', 'previous-page') as unknown as PickerRootPartComponent<'date-range'>
export const YearRangePickerNextPage = /* @__PURE__ */ createPickerMove('year', 1, 'SectileYearRangePickerNextPage', 'next-page') as unknown as PickerRootPartComponent<'date-range'>

export type { YearRangePickerValue } from '@sectile/temporal/year-range-picker'
export type { YearPickerValue } from '@sectile/temporal/year-picker'
export type {
  PickerPartProps as YearRangePickerPartProps,
  PickerPortalProps as YearRangePickerPortalProps,
  PickerYearCellSlotProps as YearRangePickerCellSlotProps,
}
