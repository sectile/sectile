import type { DatePickerOptions } from '@sectile/dom/temporal/date-picker'
import type { DateValue } from '@sectile/dom/temporal/date-field'
import {
  PickerAnchor, PickerContent, PickerGrid, PickerPortal, PickerTrigger, createPickerInput, createPickerMove, createPickerYearCell, type PickerRootPartComponent,
  createPickerRoot, type PickerPartProps, type PickerPortalProps, type PickerOpenChangeRequestHandler, type PickerPopupRootProps, type PickerRootExpose, type PickerRootSlotProps, type PickerYearCellSlotProps,
} from './picker.js'
import { pickerPopup } from './internal/picker-popup.js'
import { yearPickerCapability } from './capabilities/year-picker.capability.js'
import { PickerClose, PickerHandle, PickerOverlay, type PickerContentPartComponent, type PickerContentSlotProps } from './picker.js'
import type { SheetRootSlotProps } from './picker.js'

import { PickerYearPages, type PickerYearPagesComponent, type PickerYearPagesExpose, type PickerYearPagesSlotProps } from './internal/picker-periods.js'

export interface YearPickerRootProps extends PickerPartProps, PickerPopupRootProps {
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

export const YearPickerRoot = /* @__PURE__ */ createPickerRoot(yearPickerCapability, 'SectileYearPickerRoot', { scope: 'year-picker', granularity: 'year', defaultView: 'year', popup: pickerPopup, inlinable: true })
export interface YearPickerRootExpose extends PickerRootExpose {}
export type YearPickerOpenChangeRequestHandler = PickerOpenChangeRequestHandler
export type YearPickerRootSlotProps = PickerRootSlotProps<DateValue | null> & SheetRootSlotProps
export type YearPickerContentSlotProps = PickerContentSlotProps<DateValue | null>
export type YearPickerValueChangeHandler = NonNullable<InstanceType<typeof YearPickerRoot>['$props']['onUpdate:modelValue']>
export type YearPickerOpenChangeHandler = NonNullable<InstanceType<typeof YearPickerRoot>['$props']['onUpdate:open']>
export type YearPickerHighlightedValueChangeHandler = NonNullable<InstanceType<typeof YearPickerRoot>['$props']['onUpdate:highlightedValue']>
export const YearPickerTrigger = PickerTrigger as unknown as PickerRootPartComponent<'date'>
export const YearPickerAnchor = PickerAnchor as unknown as PickerRootPartComponent<'date'>
export const YearPickerPortal = PickerPortal
export const YearPickerOverlay = PickerOverlay
export const YearPickerHandle = PickerHandle
export const YearPickerClose = PickerClose
export const YearPickerContent = PickerContent as unknown as PickerContentPartComponent<'date'>
export const YearPickerGrid = PickerGrid as unknown as PickerRootPartComponent<'date'>
export const YearPickerCell = /* @__PURE__ */ createPickerYearCell('cell', 'SectileYearPickerCell')
export const YearPickerInput = /* @__PURE__ */ createPickerInput('input', 'SectileYearPickerInput')
export const YearPickerPreviousPage = /* @__PURE__ */ createPickerMove('year', -1, 'SectileYearPickerPreviousPage', 'previous-page') as unknown as PickerRootPartComponent<'date'>
export const YearPickerNextPage = /* @__PURE__ */ createPickerMove('year', 1, 'SectileYearPickerNextPage', 'next-page') as unknown as PickerRootPartComponent<'date'>

/** The years in one list that scrolls. Put it inside `YearPickerGrid`. */
export const YearPickerYearList: PickerYearPagesComponent = PickerYearPages
export type YearPickerYearListSlotProps = PickerYearPagesSlotProps
export type YearPickerYearListExpose = PickerYearPagesExpose

export type { YearPickerValue } from '@sectile/temporal/year-picker'
export type {
  PickerPartProps as YearPickerPartProps,
  PickerPortalProps as YearPickerPortalProps,
  PickerYearCellSlotProps as YearPickerCellSlotProps,
}
