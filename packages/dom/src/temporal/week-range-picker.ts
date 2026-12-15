import { createWeekPickerHost } from './internal/period-picker.js'
import { unwrap } from '@sectile/core/result'
import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { applyWeekRangePickerEvent, tryCreateWeekRangePickerState, type WeekRangePickerEvent } from '@sectile/temporal/week-range-picker'
import { tryCreateDateRangePicker, type DateRangePickerConnection, type DateRangePickerControlledValues, type DateRangePickerOptions } from './date-range-picker.js'
import type { DOMTemporalResult } from './internal/temporal.result.js'

export type WeekRangePickerConnection = Omit<DateRangePickerConnection, 'handleEvent'> & { handleEvent(event: WeekRangePickerEvent): boolean }
export type WeekRangePickerControlledValues = DateRangePickerControlledValues
export type WeekRangePickerOptions = DateRangePickerOptions
export type { WeekRangePickerValue } from '@sectile/temporal/week-range-picker'

/** A day-grid range picker whose ends are the first days of weeks; the last week is included whole. */
export function createWeekRangePicker(options: WeekRangePickerOptions): FacadeConnection<WeekRangePickerConnection> { return unwrap(tryCreateWeekRangePicker(options)) }

export function tryCreateWeekRangePicker(options: WeekRangePickerOptions): DOMTemporalResult<FacadeConnection<WeekRangePickerConnection>> {
  const weekStartsOn = options.policies?.weekStartsOn
  return tryCreateDateRangePicker({
    ...options,
    stateFactory: (input: Parameters<typeof tryCreateWeekRangePickerState>[0]) => tryCreateWeekRangePickerState({ ...input, ...(weekStartsOn === undefined ? {} : { weekStartsOn }) }),
    reducer: applyWeekRangePickerEvent, ...createWeekPickerHost(),
  } as WeekRangePickerOptions) as DOMTemporalResult<FacadeConnection<WeekRangePickerConnection>>
}
