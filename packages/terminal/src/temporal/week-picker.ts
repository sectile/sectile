import { createDatePicker, tryCreateDatePicker, type DatePickerConnection, type DatePickerControlledValues, type DatePickerOptions } from './date-picker.js'
import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import type { TerminalTemporalResult } from './internal/temporal.result.js'
import type { WeekPickerEvent } from '@sectile/temporal/week-picker'

export type WeekPickerConnection = Omit<DatePickerConnection, 'handleEvent'> & { handleEvent(event: WeekPickerEvent): boolean }
export type WeekPickerControlledValues = DatePickerControlledValues
export type WeekPickerOptions = DatePickerOptions
export type { WeekPickerValue } from '@sectile/temporal/week-picker'

export function createWeekPicker(options: WeekPickerOptions = {}): FacadeConnection<WeekPickerConnection> {
  return createDatePicker({ ...options, valueGranularity: 'week' } as WeekPickerOptions)
}

export function tryCreateWeekPicker(options: WeekPickerOptions = {}): TerminalTemporalResult<FacadeConnection<WeekPickerConnection>> {
  return tryCreateDatePicker({ ...options, valueGranularity: 'week' } as WeekPickerOptions)
}
