import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import {
  createDateRangePickerController as createPortableDateRangePickerController,
  type DateRangePickerController as PortableDateRangePickerController,
  type DateRangePickerEvent,
} from '@sectile/temporal/date-range-picker'
import type { CalendarKeyInput } from './internal/calendar-grid.js'
import {
  connectWholeRangePicker,
  createRangePicker,
  type RangePicker,
  type RangePickerConnection,
  type RangePickerControllerOptions,
  type RangePickerOptions,
  type UnitPickerConfiguration,
} from './internal/date-pickers.js'
import type { PickerSubmission } from './internal/picker-fields.js'
import { connectPickerPopup, type PickerConnectionOptions } from './internal/picker-popup.js'
import { createDOMTemporalFacadeConnection, type DOMTemporalResult } from './internal/temporal.result.js'

export type { DatePickerPolicies } from '@sectile/temporal/date-picker'
export type { DateRangePickerControlledValues, DateRangePickerEvent, DateRangePickerState } from '@sectile/temporal/date-range-picker'
export type { LayerCloseReason, PopupEventCause, PopupInputMethod, PopupOpenChangeDetails, PopupOpenChangeRequestDetails, PopupOpenChangeRequestHandler } from '../overlay/open-change.js'

/** What an application can change while the picker is in use. What it leaves out takes its default. */
export type DateRangePickerConfiguration = UnitPickerConfiguration
export type DateRangePickerControllerOptions = RangePickerControllerOptions
/** A picker of a range of days, before it has elements. */
export interface DateRangePickerController extends RangePicker<PortableDateRangePickerController<CalendarKeyInput>> {}

export type DateRangePickerConnectionOptions = PickerConnectionOptions<DateRangePickerController>
export type DateRangePickerOptions = RangePickerOptions

export type DateRangePickerValueChangeHandler = NonNullable<DateRangePickerOptions['onValueChange']>
export type DateRangePickerHighlightedValueChangeHandler = NonNullable<DateRangePickerOptions['onHighlightedValueChange']>
export type DateRangePickerOpenChangeHandler = NonNullable<DateRangePickerOptions['onOpenChange']>
export type DateRangePickerUpdateHandler = NonNullable<DateRangePickerOptions['onUpdate']>

export type DateRangePickerConnection = RangePickerConnection<DateRangePickerEvent>

export function createDateRangePickerController(options: DateRangePickerControllerOptions): DOMTemporalResult<DateRangePickerController> {
  return createRangePicker(options, createPortableDateRangePickerController<CalendarKeyInput>)
}

/** Connects a date range picker to the elements of its popup. Its text fields are connected with `connectDateRangeField`. */
export function connectDateRangePicker(options: DateRangePickerConnectionOptions): DateRangePickerConnection { return connectPickerPopup(options) }

/** Creates a date range picker together with the connections of its popup and of its inputs. */
export function createDateRangePicker(options: DateRangePickerOptions): FacadeConnection<DateRangePickerConnection & PickerSubmission> {
  return unwrap(tryCreateDateRangePicker(options))
}

export function tryCreateDateRangePicker(options: DateRangePickerOptions): DOMTemporalResult<FacadeConnection<DateRangePickerConnection & PickerSubmission>> {
  return createDOMTemporalFacadeConnection(options, (given: DateRangePickerOptions) => connectWholeRangePicker<DateRangePickerEvent, DateRangePickerController>(given, createDateRangePickerController))
}
