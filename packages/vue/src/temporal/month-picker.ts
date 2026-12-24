import type { DatePickerOptions } from '@sectile/dom/temporal/date-picker'
import type { DateValue } from '@sectile/dom/temporal/date-field'
import {
  PickerAnchor, PickerContent, PickerGrid, PickerPortal, PickerTrigger, createPickerInput, createPickerMonthCell, createPickerMove, type PickerRootPartComponent,
  createPickerRoot, type PickerMonthCellSlotProps, type PickerPartProps, type PickerPortalProps, type PickerOpenChangeRequestHandler, type PickerPopupRootProps, type PickerRootExpose, type PickerRootSlotProps,
} from './picker.js'
import { pickerPopup } from './internal/picker-popup.js'
import { monthPickerCapability } from './capabilities/month-picker.capability.js'
import { PickerClose, PickerHandle, PickerOverlay, type PickerContentPartComponent, type PickerContentSlotProps } from './picker.js'
import type { SheetRootSlotProps } from './picker.js'

import {
  PickerYearList, type PickerYearListComponent, type PickerYearListExpose, type PickerYearListProps, type PickerYearListSlotProps,
} from './internal/picker-periods.js'

export interface MonthPickerRootProps extends PickerPartProps, PickerPopupRootProps {
  readonly modelValue?: DateValue | null
  readonly defaultValue?: DateValue | null
  readonly highlightedValue?: DateValue
  readonly defaultHighlightedValue?: DateValue; readonly referenceDate?: DateValue
  readonly defaultView?: PickerRootSlotProps['viewMode']
  /** Presents the grid in flow, without a trigger or popup. Read once, when the picker is created. */
  readonly inline?: boolean
  readonly disabled?: boolean
  readonly?: boolean
  readonly required?: boolean
  readonly label?: string
  readonly policies?: DatePickerOptions['policies']
}

export const MonthPickerRoot = /* @__PURE__ */ createPickerRoot(monthPickerCapability, 'SectileMonthPickerRoot', { scope: 'month-picker', granularity: 'month', defaultView: 'year', popup: pickerPopup, inlinable: true })
export interface MonthPickerRootExpose extends PickerRootExpose {}
export type MonthPickerOpenChangeRequestHandler = PickerOpenChangeRequestHandler
export type MonthPickerRootSlotProps = PickerRootSlotProps<DateValue | null> & SheetRootSlotProps
export type MonthPickerContentSlotProps = PickerContentSlotProps<DateValue | null>
export type MonthPickerValueChangeHandler = NonNullable<InstanceType<typeof MonthPickerRoot>['$props']['onUpdate:modelValue']>
export type MonthPickerOpenChangeHandler = NonNullable<InstanceType<typeof MonthPickerRoot>['$props']['onUpdate:open']>
export type MonthPickerHighlightedValueChangeHandler = NonNullable<InstanceType<typeof MonthPickerRoot>['$props']['onUpdate:highlightedValue']>
export const MonthPickerTrigger = PickerTrigger as unknown as PickerRootPartComponent<'date'>
export const MonthPickerAnchor = PickerAnchor as unknown as PickerRootPartComponent<'date'>
export const MonthPickerPortal = PickerPortal
export const MonthPickerOverlay = PickerOverlay
export const MonthPickerHandle = PickerHandle
export const MonthPickerClose = PickerClose
export const MonthPickerContent = PickerContent as unknown as PickerContentPartComponent<'date'>
export const MonthPickerGrid = PickerGrid as unknown as PickerRootPartComponent<'date'>
export const MonthPickerCell = /* @__PURE__ */ createPickerMonthCell('cell', 'SectileMonthPickerCell')
export const MonthPickerInput = /* @__PURE__ */ createPickerInput('input', 'SectileMonthPickerInput')
export const MonthPickerPreviousYear = /* @__PURE__ */ createPickerMove('year', -1, 'SectileMonthPickerPreviousYear') as unknown as PickerRootPartComponent<'date'>
export const MonthPickerNextYear = /* @__PURE__ */ createPickerMove('year', 1, 'SectileMonthPickerNextYear') as unknown as PickerRootPartComponent<'date'>

/** The months of many years in one list that scrolls. Put it inside `MonthPickerGrid`. */
export const MonthPickerYearList: PickerYearListComponent = PickerYearList
export type MonthPickerYearListProps = PickerYearListProps
export type MonthPickerYearListSlotProps = PickerYearListSlotProps
export type MonthPickerYearListExpose = PickerYearListExpose

export type { MonthPickerValue } from '@sectile/temporal/month-picker'
export type {
  PickerMonthCellSlotProps as MonthPickerCellSlotProps,
  PickerPartProps as MonthPickerPartProps,
  PickerPortalProps as MonthPickerPortalProps,
}
