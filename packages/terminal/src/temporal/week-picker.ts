import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import { createWeekPickerController, type WeekPickerEvent, type WeekPickerState } from '@sectile/temporal/week-picker'
import type { TerminalKeyboardInput } from '../keyboard.js'
import type { DatePickerConfiguration, DatePickerControlledValues, DatePickerOptions } from './date-picker.js'
import { createTerminalCalendar, type TerminalCalendarConnection } from './internal/calendar-control.js'
import type { TerminalTemporalResult } from './internal/temporal.result.js'

export type { WeekPickerValue } from '@sectile/temporal/week-picker'
export type WeekPickerControlledValues = DatePickerControlledValues
export type WeekPickerOptions = DatePickerOptions

export interface WeekPickerConnection
  extends TerminalCalendarConnection<WeekPickerState, WeekPickerEvent, DatePickerConfiguration, WeekPickerControlledValues> {}

export function createWeekPicker(options: WeekPickerOptions = {}): FacadeConnection<WeekPickerConnection> { return unwrap(tryCreateWeekPicker(options)) }

export function tryCreateWeekPicker(options: WeekPickerOptions = {}): TerminalTemporalResult<FacadeConnection<WeekPickerConnection>> {
  return createTerminalCalendar(options, createWeekPickerController<TerminalKeyboardInput>)
}
