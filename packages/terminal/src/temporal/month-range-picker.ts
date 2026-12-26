import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import { createMonthRangePickerController, type MonthRangePickerEvent, type MonthRangePickerState } from '@sectile/temporal/month-range-picker'
import type { TerminalKeyboardInput } from '../keyboard.js'
import type { DatePickerConfiguration } from './date-picker.js'
import type { DateRangePickerControlledValues, DateRangePickerOptions } from './date-range-picker.js'
import { createTerminalCalendar, type TerminalCalendarConnection } from './internal/calendar-control.js'
import type { TerminalTemporalResult } from './internal/temporal.result.js'

export type { MonthRangePickerValue } from '@sectile/temporal/month-range-picker'
export type MonthRangePickerControlledValues = DateRangePickerControlledValues
export type MonthRangePickerOptions = DateRangePickerOptions

export interface MonthRangePickerConnection
  extends TerminalCalendarConnection<MonthRangePickerState, MonthRangePickerEvent, DatePickerConfiguration, MonthRangePickerControlledValues> {}

export function createMonthRangePicker(options: MonthRangePickerOptions = {}): FacadeConnection<MonthRangePickerConnection> {
  return unwrap(tryCreateMonthRangePicker(options))
}

export function tryCreateMonthRangePicker(options: MonthRangePickerOptions = {}): TerminalTemporalResult<FacadeConnection<MonthRangePickerConnection>> {
  return createTerminalCalendar(options, createMonthRangePickerController<TerminalKeyboardInput>)
}
