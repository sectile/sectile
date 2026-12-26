import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { CalendarConfiguration as PortableCalendarConfiguration } from '@sectile/temporal/calendar'
import {
  createRangeCalendarController as createPortableRangeCalendarController,
  type RangeCalendarController as PortableRangeCalendarController,
  type RangeCalendarControllerOptions as PortableRangeCalendarControllerOptions,
} from '@sectile/temporal/range-calendar'
import { connectCalendar, type CalendarConfiguration, type CalendarConnection, type CalendarConnectionOptions } from './calendar.js'
import { createPageCalendar, type CalendarKeyInput, type PageCalendar } from './internal/calendar-grid.js'
import { createDOMTemporalFacadeConnection, type DOMTemporalResult } from './internal/temporal.result.js'

export type { RangeCalendarControlledValues, RangeCalendarEvent, RangeCalendarState } from '@sectile/temporal/range-calendar'

/** What an application can change while the calendar is in use. What it leaves out takes its default. */
export type RangeCalendarConfiguration = CalendarConfiguration

export interface RangeCalendarControllerOptions
  extends RangeCalendarConfiguration, Omit<PortableRangeCalendarControllerOptions, keyof PortableCalendarConfiguration> {}

export interface RangeCalendarController extends PageCalendar<PortableRangeCalendarController<CalendarKeyInput>, RangeCalendarConfiguration> {}

export type RangeCalendarConnectionOptions = CalendarConnectionOptions<RangeCalendarController>
export type RangeCalendarOptions = RangeCalendarControllerOptions & Omit<RangeCalendarConnectionOptions, 'controller'>
export type RangeCalendarConnection = CalendarConnection<RangeCalendarController>

export function createRangeCalendarController(options: RangeCalendarControllerOptions): DOMTemporalResult<RangeCalendarController> {
  return createPageCalendar(options, createPortableRangeCalendarController<CalendarKeyInput>, true)
}

/** Connects a calendar in which a person picks the two ends of a range to its grid. */
export function connectRangeCalendar(options: RangeCalendarConnectionOptions): RangeCalendarConnection { return connectCalendar(options) }

export function createRangeCalendar(options: RangeCalendarOptions): FacadeConnection<RangeCalendarConnection> { return unwrap(tryCreateRangeCalendar(options)) }

export function tryCreateRangeCalendar(options: RangeCalendarOptions): DOMTemporalResult<FacadeConnection<RangeCalendarConnection>> {
  return createDOMTemporalFacadeConnection(options, ({ grid, onUpdate, ...rules }: RangeCalendarOptions): DOMTemporalResult<RangeCalendarConnection> => {
    const controller = createRangeCalendarController(rules)
    return controller.ok ? { ok: true, value: connectRangeCalendar({ controller: controller.value, grid, ...(onUpdate && { onUpdate }) }) } : controller
  })
}
