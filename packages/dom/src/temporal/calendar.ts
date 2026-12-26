import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import {
  createCalendarController as createPortableCalendarController,
  type CalendarConfiguration as PortableCalendarConfiguration,
  type CalendarController as PortableCalendarController,
  type CalendarControllerOptions as PortableCalendarControllerOptions,
} from '@sectile/temporal/calendar'
import {
  connectCalendarGrid,
  createPageCalendar,
  type CalendarCellDate,
  type CalendarGridConnection,
  type CalendarGridController,
  type CalendarGridOptions,
  type CalendarKeyInput,
  type CalendarPageConfiguration,
  type PageCalendar,
} from './internal/calendar-grid.js'
import { createDOMTemporalFacadeConnection, type DOMTemporalResult } from './internal/temporal.result.js'

export type {
  CalendarCell,
  CalendarCellUnit,
  CalendarControlledValues,
  CalendarEvent,
  CalendarListLayout,
  CalendarListSizes,
  CalendarMonthValue,
  CalendarPolicies,
  CalendarState,
  CalendarView,
  CalendarViewMode,
} from '@sectile/temporal/calendar'
export type { DateValue } from '@sectile/temporal/date-field'
export {
  getCalendarCellAttributes,
  getCalendarGridAttributes,
  type CalendarCellDate,
  type CalendarGridController,
  type CalendarGridReader,
  type CalendarKeyInput,
} from './internal/calendar-grid.js'
export {
  createCalendarListScroll,
  type CalendarListScroll,
  type CalendarListScrollOptions,
  type CalendarListScrollRange,
} from './internal/list-scroll.js'

/** What an application can change while the calendar is in use. What it leaves out takes its default. */
export interface CalendarConfiguration extends PortableCalendarConfiguration, CalendarPageConfiguration {}

export interface CalendarControllerOptions
  extends CalendarConfiguration, Omit<PortableCalendarControllerOptions, keyof PortableCalendarConfiguration> {}

export interface CalendarController extends PageCalendar<PortableCalendarController<CalendarKeyInput>, CalendarConfiguration> {}

export type CalendarConnectionOptions<Controller extends CalendarGridController = CalendarController> = CalendarGridOptions<Controller>
export type CalendarOptions = CalendarControllerOptions & Omit<CalendarConnectionOptions, 'controller'>

export type CalendarValueChangeHandler = NonNullable<CalendarOptions['onValueChange']>
export type CalendarHighlightedValueChangeHandler = NonNullable<CalendarOptions['onHighlightedValueChange']>
export type CalendarUpdateHandler = NonNullable<CalendarOptions['onUpdate']>

export type CalendarConnection<Controller extends CalendarGridController = CalendarController> = CalendarGridConnection<
  ReturnType<Controller['getSnapshot']>['state'], Parameters<Controller['handleEvent']>[0], Controller['configuration'],
  Parameters<Controller['syncControlledValues']>[0], CalendarCellDate
>

export function createCalendarController(options: CalendarControllerOptions): DOMTemporalResult<CalendarController> {
  return createPageCalendar(options, createPortableCalendarController<CalendarKeyInput>)
}

/** Connects a calendar that is part of its page to its grid: one of days, of months or of years, for one value or for a range. */
export function connectCalendar<Controller extends CalendarGridController = CalendarController>(
  options: CalendarConnectionOptions<Controller>,
): CalendarConnection<Controller> {
  return connectCalendarGrid(options) as unknown as CalendarConnection<Controller>
}

export function createCalendar(options: CalendarOptions): FacadeConnection<CalendarConnection> { return unwrap(tryCreateCalendar(options)) }

export function tryCreateCalendar(options: CalendarOptions): DOMTemporalResult<FacadeConnection<CalendarConnection>> {
  return createDOMTemporalFacadeConnection(options, ({ grid, onUpdate, ...rules }: CalendarOptions): DOMTemporalResult<CalendarConnection> => {
    const controller = createCalendarController(rules)
    return controller.ok ? { ok: true, value: connectCalendar({ controller: controller.value, grid, ...(onUpdate && { onUpdate }) }) } : controller
  })
}
