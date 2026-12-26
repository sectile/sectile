import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import { createYearPickerController, type YearPickerEvent, type YearPickerState } from '@sectile/temporal/year-picker'
import type { TerminalKeyboardInput } from '../keyboard.js'
import type { DatePickerConfiguration, DatePickerControlledValues, DatePickerOptions } from './date-picker.js'
import { createTerminalCalendar, type TerminalCalendarConnection } from './internal/calendar-control.js'
import type { TerminalTemporalResult } from './internal/temporal.result.js'

export type { YearPickerValue } from '@sectile/temporal/year-picker'
export type YearPickerControlledValues = DatePickerControlledValues
export type YearPickerOptions = DatePickerOptions

export interface YearPickerConnection
  extends TerminalCalendarConnection<YearPickerState, YearPickerEvent, DatePickerConfiguration, YearPickerControlledValues> {}

export function createYearPicker(options: YearPickerOptions = {}): FacadeConnection<YearPickerConnection> { return unwrap(tryCreateYearPicker(options)) }

export function tryCreateYearPicker(options: YearPickerOptions = {}): TerminalTemporalResult<FacadeConnection<YearPickerConnection>> {
  return createTerminalCalendar(options, createYearPickerController<TerminalKeyboardInput>)
}
