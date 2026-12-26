import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import {
  createCalendarController,
  type CalendarConfiguration as PortableCalendarConfiguration,
  type CalendarControlledValues,
  type CalendarControllerOptions,
  type CalendarEvent,
  type CalendarState,
} from '@sectile/temporal/calendar'
import type { TerminalKeyboardInput } from '../keyboard.js'
import { createTerminalCalendar, type TerminalCalendarConnection } from './internal/calendar-control.js'
import type { RequiredConfiguration } from './internal/required-rule.js'
import type { TerminalTemporalResult } from './internal/temporal.result.js'

export type {
  CalendarCell,
  CalendarCellUnit,
  CalendarControlledValues,
  CalendarEvent,
  CalendarKey,
  CalendarMonthValue,
  CalendarPolicies,
  CalendarState,
  CalendarView,
  CalendarViewMode,
} from '@sectile/temporal/calendar'
export type { DateValue } from '@sectile/temporal/date-field'
export { toCalendarKey } from './internal/calendar-control.js'

/** What an application can change while the calendar is in use. What it leaves out takes its default. */
export interface CalendarConfiguration extends PortableCalendarConfiguration, RequiredConfiguration {}

export interface CalendarOptions extends CalendarConfiguration, Omit<CalendarControllerOptions, keyof PortableCalendarConfiguration> {
  readonly onUpdate?: () => void
}

export type CalendarValueChangeHandler = NonNullable<CalendarOptions['onValueChange']>
export type CalendarHighlightedValueChangeHandler = NonNullable<CalendarOptions['onHighlightedValueChange']>
export type CalendarUpdateHandler = NonNullable<CalendarOptions['onUpdate']>

export interface CalendarConnection extends TerminalCalendarConnection<CalendarState, CalendarEvent, CalendarConfiguration, CalendarControlledValues> {}

export function createCalendar(options: CalendarOptions = {}): FacadeConnection<CalendarConnection> {
  return unwrap(tryCreateCalendar(options))
}

export function tryCreateCalendar(options: CalendarOptions = {}): TerminalTemporalResult<FacadeConnection<CalendarConnection>> {
  return createTerminalCalendar(options, createCalendarController<TerminalKeyboardInput>)
}
