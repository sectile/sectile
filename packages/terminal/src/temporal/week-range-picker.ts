import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import { createWeekRangePickerController, type WeekRangePickerEvent, type WeekRangePickerState } from '@sectile/temporal/week-range-picker'
import type { TerminalKeyboardInput } from '../keyboard.js'
import type { DatePickerConfiguration } from './date-picker.js'
import type { DateRangePickerControlledValues, DateRangePickerOptions } from './date-range-picker.js'
import { createTerminalCalendar, type TerminalCalendarConnection } from './internal/calendar-control.js'
import type { TerminalTemporalResult } from './internal/temporal.result.js'

export type { WeekRangePickerValue } from '@sectile/temporal/week-range-picker'
export type WeekRangePickerControlledValues = DateRangePickerControlledValues
export type WeekRangePickerOptions = DateRangePickerOptions

export interface WeekRangePickerConnection
  extends TerminalCalendarConnection<WeekRangePickerState, WeekRangePickerEvent, DatePickerConfiguration, WeekRangePickerControlledValues> {}

export function createWeekRangePicker(options: WeekRangePickerOptions = {}): FacadeConnection<WeekRangePickerConnection> {
  return unwrap(tryCreateWeekRangePicker(options))
}

export function tryCreateWeekRangePicker(options: WeekRangePickerOptions = {}): TerminalTemporalResult<FacadeConnection<WeekRangePickerConnection>> {
  return createTerminalCalendar(options, createWeekRangePickerController<TerminalKeyboardInput>)
}
