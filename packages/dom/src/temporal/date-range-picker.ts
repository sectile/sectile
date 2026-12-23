import { unwrap } from '@sectile/core/result'
import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { createChoicePopupHost } from '../choice/choice-popup.js'
import { tryCreateRangePicker, type DateRangePickerConnection, type DateRangePickerOptions } from './internal/range-picker.js'
import type { DOMTemporalResult } from './internal/temporal.result.js'

export type {
  DateRangePickerConnection, DateRangePickerControlledValues, DateRangePickerHighlightedValueChangeHandler, DateRangePickerOpenChangeHandler,
  DateRangePickerOptions, DateRangePickerUpdateHandler, DateRangePickerValueChangeHandler,
} from './internal/range-picker.js'
export type { DatePickerPolicies } from '@sectile/temporal/date-picker'
export type { LayerCloseReason, PopupEventCause, PopupInputMethod, PopupOpenChangeDetails, PopupOpenChangeRequestDetails, PopupOpenChangeRequestHandler } from '../overlay/open-change.js'

export function createDateRangePicker(options: DateRangePickerOptions): FacadeConnection<DateRangePickerConnection> {
  return unwrap(tryCreateDateRangePicker(options))
}

export function tryCreateDateRangePicker(options: DateRangePickerOptions): DOMTemporalResult<FacadeConnection<DateRangePickerConnection>> {
  return tryCreateRangePicker(options, createChoicePopupHost)
}
