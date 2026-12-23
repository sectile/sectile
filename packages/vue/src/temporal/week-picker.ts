import type { DatePickerOptions } from '@sectile/dom/temporal/date-picker'
import type { DateValue } from '@sectile/dom/temporal/date-field'
import {
  PickerAnchor, PickerCell, PickerContent, PickerGrid, PickerMonthCell, PickerPortal, PickerTrigger, createPickerInput, createPickerMove, createPickerViewTrigger, type PickerRootPartComponent,
  createPickerRoot, type PickerCellSlotProps, type PickerMonthCellSlotProps, type PickerPartProps, type PickerPortalProps, type PickerOpenChangeRequestHandler, type PickerPopupRootProps, type PickerRootExpose, type PickerRootSlotProps,
} from './picker.js'
import { pickerPopup } from './internal/picker-popup.js'
import { weekPickerCapability } from './capabilities/week-picker.capability.js'
import { PickerClose, PickerHandle, PickerOverlay, type PickerContentPartComponent, type PickerContentSlotProps } from './picker.js'
import type { SheetRootSlotProps } from './picker.js'

export interface WeekPickerRootProps extends PickerPartProps, PickerPopupRootProps {
  /** The first day of the selected week. */
  readonly modelValue?: DateValue | null; readonly defaultValue?: DateValue | null
  readonly highlightedValue?: DateValue; readonly defaultHighlightedValue?: DateValue; readonly referenceDate?: DateValue
  readonly defaultView?: PickerRootSlotProps['viewMode']
  readonly disabled?: boolean; readonly?: boolean
  readonly required?: boolean; readonly label?: string; readonly policies?: DatePickerOptions['policies']
}
export const WeekPickerRoot = /* @__PURE__ */ createPickerRoot(weekPickerCapability, 'SectileWeekPickerRoot', { scope: 'week-picker', defaultView: 'month', popup: pickerPopup, weekSelection: true })
export interface WeekPickerRootExpose extends PickerRootExpose {}
export type WeekPickerOpenChangeRequestHandler = PickerOpenChangeRequestHandler
export type WeekPickerRootSlotProps = PickerRootSlotProps<DateValue | null> & SheetRootSlotProps
export type WeekPickerContentSlotProps = PickerContentSlotProps<DateValue | null>
export type WeekPickerValueChangeHandler = NonNullable<InstanceType<typeof WeekPickerRoot>['$props']['onUpdate:modelValue']>
export type WeekPickerOpenChangeHandler = NonNullable<InstanceType<typeof WeekPickerRoot>['$props']['onUpdate:open']>
export type WeekPickerHighlightedValueChangeHandler = NonNullable<InstanceType<typeof WeekPickerRoot>['$props']['onUpdate:highlightedValue']>
export const WeekPickerTrigger = PickerTrigger as unknown as PickerRootPartComponent<'date'>
export const WeekPickerAnchor = PickerAnchor as unknown as PickerRootPartComponent<'date'>
export const WeekPickerPortal = PickerPortal
export const WeekPickerOverlay = PickerOverlay
export const WeekPickerHandle = PickerHandle
export const WeekPickerClose = PickerClose
export const WeekPickerContent = PickerContent as unknown as PickerContentPartComponent<'date'>
export const WeekPickerGrid = PickerGrid as unknown as PickerRootPartComponent<'date'>
export const WeekPickerCell = PickerCell
export const WeekPickerMonthCell = PickerMonthCell
export const WeekPickerInput = /* @__PURE__ */ createPickerInput('input', 'SectileWeekPickerInput')
export const WeekPickerPreviousWeek = /* @__PURE__ */ createPickerMove('week', -1, 'SectileWeekPickerPreviousWeek') as unknown as PickerRootPartComponent<'date'>
export const WeekPickerNextWeek = /* @__PURE__ */ createPickerMove('week', 1, 'SectileWeekPickerNextWeek') as unknown as PickerRootPartComponent<'date'>
export const WeekPickerPreviousMonth = /* @__PURE__ */ createPickerMove('month', -1, 'SectileWeekPickerPreviousMonth') as unknown as PickerRootPartComponent<'date'>
export const WeekPickerNextMonth = /* @__PURE__ */ createPickerMove('month', 1, 'SectileWeekPickerNextMonth') as unknown as PickerRootPartComponent<'date'>
export const WeekPickerPreviousYear = /* @__PURE__ */ createPickerMove('year', -1, 'SectileWeekPickerPreviousYear') as unknown as PickerRootPartComponent<'date'>
export const WeekPickerNextYear = /* @__PURE__ */ createPickerMove('year', 1, 'SectileWeekPickerNextYear') as unknown as PickerRootPartComponent<'date'>
export const WeekPickerMonthViewTrigger = /* @__PURE__ */ createPickerViewTrigger('month', 'SectileWeekPickerMonthViewTrigger') as unknown as PickerRootPartComponent<'date'>
export const WeekPickerYearViewTrigger = /* @__PURE__ */ createPickerViewTrigger('year', 'SectileWeekPickerYearViewTrigger') as unknown as PickerRootPartComponent<'date'>
export type { DateValue, PickerCellSlotProps as WeekPickerCellSlotProps, PickerMonthCellSlotProps as WeekPickerMonthCellSlotProps, PickerPartProps as WeekPickerPartProps, PickerPortalProps as WeekPickerPortalProps }
