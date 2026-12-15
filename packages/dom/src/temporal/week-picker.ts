import { createWeekPickerHost } from './internal/period-picker.js'
import { unwrap } from '@sectile/core/result'
import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { applyWeekPickerEvent, tryCreateWeekPickerState, type WeekPickerEvent, type WeekPickerValue } from '@sectile/temporal/week-picker'
import { tryCreateDatePicker, type DatePickerConnection, type DatePickerControlledValues, type DatePickerOptions } from './date-picker.js'
import type { DOMTemporalResult } from './internal/temporal.result.js'

export type WeekPickerConnection = Omit<DatePickerConnection, 'handleEvent'> & { handleEvent(event: WeekPickerEvent): boolean }
export type WeekPickerControlledValues = DatePickerControlledValues
export type WeekPickerOptions = DatePickerOptions
export type { WeekPickerValue } from '@sectile/temporal/week-picker'

/** A day-grid picker whose value is the first day of a week; every cell of the selected week is selected. */
export function createWeekPicker(options: WeekPickerOptions): FacadeConnection<WeekPickerConnection> {
  return unwrap(tryCreateWeekPicker(options))
}

export function tryCreateWeekPicker(options: WeekPickerOptions): DOMTemporalResult<FacadeConnection<WeekPickerConnection>> {
  const weekStartsOn = options.policies?.weekStartsOn
  return tryCreateDatePicker({
    ...options,
    stateFactory: (input: Parameters<typeof tryCreateWeekPickerState>[0]) => tryCreateWeekPickerState({ ...input, ...(weekStartsOn === undefined ? {} : { weekStartsOn }) }),
    reducer: applyWeekPickerEvent, ...createWeekPickerHost(),
  } as WeekPickerOptions) as DOMTemporalResult<FacadeConnection<WeekPickerConnection>>
}
