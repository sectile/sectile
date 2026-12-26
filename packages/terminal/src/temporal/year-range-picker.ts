import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import { createYearRangePickerController, type YearRangePickerEvent, type YearRangePickerState } from '@sectile/temporal/year-range-picker'
import type { TerminalKeyboardInput } from '../keyboard.js'
import type { DatePickerConfiguration } from './date-picker.js'
import type { DateRangePickerControlledValues, DateRangePickerOptions } from './date-range-picker.js'
import { createTerminalCalendar, type TerminalCalendarConnection } from './internal/calendar-control.js'
import type { TerminalTemporalResult } from './internal/temporal.result.js'

export type { YearRangePickerValue } from '@sectile/temporal/year-range-picker'
export type YearRangePickerControlledValues = DateRangePickerControlledValues
export type YearRangePickerOptions = DateRangePickerOptions

export interface YearRangePickerConnection
  extends TerminalCalendarConnection<YearRangePickerState, YearRangePickerEvent, DatePickerConfiguration, YearRangePickerControlledValues> {}

export function createYearRangePicker(options: YearRangePickerOptions = {}): FacadeConnection<YearRangePickerConnection> {
  return unwrap(tryCreateYearRangePicker(options))
}

export function tryCreateYearRangePicker(options: YearRangePickerOptions = {}): TerminalTemporalResult<FacadeConnection<YearRangePickerConnection>> {
  return createTerminalCalendar(options, createYearRangePickerController<TerminalKeyboardInput>)
}
