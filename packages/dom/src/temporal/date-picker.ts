import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import {
  createDatePickerController as createPortableDatePickerController,
  type DatePickerController as PortableDatePickerController,
  type DatePickerEvent,
} from '@sectile/temporal/date-picker'
import type { CalendarKeyInput } from './internal/calendar-grid.js'
import {
  connectWholeSinglePicker,
  createSinglePicker,
  type SinglePicker,
  type SinglePickerConnection,
  type SinglePickerControllerOptions,
  type SinglePickerOptions,
  type UnitPickerConfiguration,
} from './internal/date-pickers.js'
import type { PickerSubmission } from './internal/picker-fields.js'
import { connectPickerPopup, type PickerConnectionOptions } from './internal/picker-popup.js'
import { createDOMTemporalFacadeConnection, type DOMTemporalResult } from './internal/temporal.result.js'

export { calendarID, createCalendarMonth, createCalendarWeek, createCalendarYear, isCalendarValueAvailable } from '@sectile/temporal/calendar'
export type { CalendarMonthValue, CalendarViewMode } from '@sectile/temporal/calendar'
export type { DatePickerControlledValues, DatePickerEvent, DatePickerPolicies, DatePickerState } from '@sectile/temporal/date-picker'
export type { ChoicePopupOptions } from '../choice/choice-popup.js'
export type { AnchorHiddenPolicy, AnchoredPopupDismissalOptions, PopupPositionOptions } from '../overlay/host/anchored-popup.js'
export type { LayerCloseReason, PopupEventCause, PopupInputMethod, PopupOpenChangeDetails, PopupOpenChangeRequestDetails, PopupOpenChangeRequestHandler } from '../overlay/open-change.js'
export type { PickerPopupElements } from './internal/picker-popup.js'

/** What an application can change while the picker is in use. What it leaves out takes its default. */
export type DatePickerConfiguration = UnitPickerConfiguration
export type DatePickerControllerOptions = SinglePickerControllerOptions
/** A picker of a day, before it has elements. */
export interface DatePickerController extends SinglePicker<PortableDatePickerController<CalendarKeyInput>> {}

export type DatePickerConnectionOptions = PickerConnectionOptions<DatePickerController>
export type DatePickerOptions = SinglePickerOptions

export type DatePickerValueChangeHandler = NonNullable<DatePickerOptions['onValueChange']>
export type DatePickerHighlightedValueChangeHandler = NonNullable<DatePickerOptions['onHighlightedValueChange']>
export type DatePickerOpenChangeHandler = NonNullable<DatePickerOptions['onOpenChange']>
export type DatePickerUpdateHandler = NonNullable<DatePickerOptions['onUpdate']>

export type DatePickerConnection = SinglePickerConnection<DatePickerEvent>

export function createDatePickerController(options: DatePickerControllerOptions): DOMTemporalResult<DatePickerController> {
  return createSinglePicker(options, createPortableDatePickerController<CalendarKeyInput>)
}

/** Connects a date picker to the elements of its popup. Its text field is connected with `connectDateField`. */
export function connectDatePicker(options: DatePickerConnectionOptions): DatePickerConnection { return connectPickerPopup(options) }

/** Creates a date picker together with the connections of its popup and of its input. */
export function createDatePicker(options: DatePickerOptions): FacadeConnection<DatePickerConnection & PickerSubmission> {
  return unwrap(tryCreateDatePicker(options))
}

export function tryCreateDatePicker(options: DatePickerOptions): DOMTemporalResult<FacadeConnection<DatePickerConnection & PickerSubmission>> {
  return createDOMTemporalFacadeConnection(options, (given: DatePickerOptions) => connectWholeSinglePicker<DatePickerEvent, DatePickerController>(given, createDatePickerController))
}
