import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import { createMonthPickerController, type MonthPickerEvent, type MonthPickerState } from '@sectile/temporal/month-picker'
import type { TerminalKeyboardInput } from '../keyboard.js'
import type { DatePickerConfiguration, DatePickerControlledValues, DatePickerOptions } from './date-picker.js'
import { createTerminalCalendar, type TerminalCalendarConnection } from './internal/calendar-control.js'
import type { TerminalTemporalResult } from './internal/temporal.result.js'

export type { MonthPickerValue } from '@sectile/temporal/month-picker'
export type MonthPickerControlledValues = DatePickerControlledValues
export type MonthPickerOptions = DatePickerOptions

export interface MonthPickerConnection
  extends TerminalCalendarConnection<MonthPickerState, MonthPickerEvent, DatePickerConfiguration, MonthPickerControlledValues> {}

export function createMonthPicker(options: MonthPickerOptions = {}): FacadeConnection<MonthPickerConnection> { return unwrap(tryCreateMonthPicker(options)) }

export function tryCreateMonthPicker(options: MonthPickerOptions = {}): TerminalTemporalResult<FacadeConnection<MonthPickerConnection>> {
  return createTerminalCalendar(options, createMonthPickerController<TerminalKeyboardInput>)
}
