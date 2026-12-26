import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { CalendarConfiguration as PortableCalendarConfiguration } from '@sectile/temporal/calendar'
import {
  createRangeCalendarController,
  type RangeCalendarControlledValues,
  type RangeCalendarControllerOptions,
  type RangeCalendarEvent,
  type RangeCalendarState,
} from '@sectile/temporal/range-calendar'
import type { TerminalKeyboardInput } from '../keyboard.js'
import type { CalendarConfiguration } from './calendar.js'
import { createTerminalCalendar, type TerminalCalendarConnection } from './internal/calendar-control.js'
import type { TerminalTemporalResult } from './internal/temporal.result.js'

export type { RangeCalendarControlledValues } from '@sectile/temporal/range-calendar'

export interface RangeCalendarOptions extends CalendarConfiguration, Omit<RangeCalendarControllerOptions, keyof PortableCalendarConfiguration> {
  readonly onUpdate?: () => void
}

export interface RangeCalendarConnection
  extends TerminalCalendarConnection<RangeCalendarState, RangeCalendarEvent, CalendarConfiguration, RangeCalendarControlledValues> {}

export function createRangeCalendar(options: RangeCalendarOptions = {}): FacadeConnection<RangeCalendarConnection> {
  return unwrap(tryCreateRangeCalendar(options))
}

export function tryCreateRangeCalendar(options: RangeCalendarOptions = {}): TerminalTemporalResult<FacadeConnection<RangeCalendarConnection>> {
  return createTerminalCalendar(options, createRangeCalendarController<TerminalKeyboardInput>)
}
