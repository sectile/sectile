/** Calendars and pickers: the keys that move in them, and the days and months that they show. */
import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import type { RevisionResult } from '@sectile/core/revision'
import type { TemporalErrorCode } from '@sectile/temporal'
import {
  createCalendarMonth,
  createCalendarWeek,
  createCalendarYear,
  type CalendarCell,
  type CalendarCellUnit,
  type CalendarDateValue,
  type CalendarHost,
  type CalendarKey,
  type CalendarMonthValue,
  type CalendarPolicies,
  type PickerCalendar,
} from '@sectile/temporal/calendar'
import type { DateValue } from '@sectile/temporal/date-field'
import { unsupportedKey } from '../../choice/terminal-choice.js'
import {
  TerminalConfiguredControl,
  type TerminalConfiguration,
  type TerminalConfiguredConnection,
  type TerminalConfiguredController,
} from '../../composite/terminal-control.js'
import type { TerminalKeyboardInput } from '../../keyboard.js'
import { currentReferenceDate } from './reference-date.js'
import { configuredWithRequired, withRequiredRule, type RequiredConfiguration } from './required-rule.js'
import { createTerminalTemporalFacadeConnection, type TerminalTemporalResult } from './temporal.result.js'

/** The key of a calendar that an input stands for. A key with Alt or Control belongs to the application. */
export function toCalendarKey({ key, altKey, ctrlKey, shiftKey }: TerminalKeyboardInput): CalendarKey | 'close' | null {
  if (altKey === true || ctrlKey === true) return null
  switch (key) {
    case 'left': case 'right': case 'up': case 'down': case 'end': return key
    case 'home': return 'start'
    case 'page-up': return shiftKey === true ? 'shift-page-up' : 'page-up'
    case 'page-down': return shiftKey === true ? 'shift-page-down' : 'page-down'
    case 'enter': case 'space': return 'select'
    case 'escape': return 'close'
    default: return null
  }
}

export interface TerminalCalendarConnection<State, Event, Configuration, Values>
  extends TerminalConfiguredConnection<Event, State, Configuration, Values, TemporalErrorCode> {
  /** The weeks that show the month in view, with the days of its neighbors that fill them. */
  getMonth(): readonly (readonly CalendarDateValue[])[]
  /** The week of the highlighted day. */
  getWeek(): readonly CalendarDateValue[]
  /** The months of the year in view, three in a row. */
  getYear(): readonly (readonly CalendarMonthValue[])[]
  /**
   * What the calendar says about a cell to draw. `cell` says what the date stands for. Without it the cell is one of those
   * that the calendar shows now.
   */
  readCell(date: CalendarDateValue, cell?: CalendarCellUnit): CalendarCell
}

/** A calendar without a screen, as Temporal has it. */
interface PortableCalendar<State, Event, Configuration, Values>
  extends TerminalConfiguredController<Event, State, never, Configuration, Values, TemporalErrorCode> {
  getCalendar(): PickerCalendar
  getWeekStart(): NonNullable<CalendarPolicies['weekStartsOn']>
  handleKeyboardInput(input: TerminalKeyboardInput): RevisionResult<State, never, TemporalErrorCode>
  readCell(date: CalendarDateValue, cell?: CalendarCellUnit): CalendarCell
}

interface CalendarStart extends RequiredConfiguration {
  readonly referenceDate?: DateValue
  readonly onUpdate?: () => void
}

class TerminalCalendar<State, Event, Configuration, Values>
  extends TerminalConfiguredControl<
    Event, State, never, Configuration, Values, PortableCalendar<State, Event, Configuration, Values>, TemporalErrorCode
  >
  implements TerminalCalendarConnection<State, Event, Configuration, Values> {
  public getMonth(): readonly (readonly CalendarDateValue[])[] { return createCalendarMonth(this.controller.getCalendar().view, this.controller.getWeekStart()) }
  public getWeek(): readonly CalendarDateValue[] { return createCalendarWeek(this.controller.getCalendar().highlighted, this.controller.getWeekStart()) }
  public getYear(): readonly (readonly CalendarMonthValue[])[] { return createCalendarYear(this.controller.getCalendar().view.year) }
  public readCell(date: CalendarDateValue, cell?: CalendarCellUnit): CalendarCell { return this.controller.readCell(date, cell) }

  /** Temporal knows what the other keys do in the view that is shown, and that a closed picker leaves Escape alone. */
  public override handleKeyboardInput(input: TerminalKeyboardInput): boolean {
    const event = this.toEvent(input)
    return event === null ? this.change(() => this.controller.handleKeyboardInput(input).ok) : this.handleEvent(event)
  }
}

/** `toEvent` reads the keys that only one kind of picker has. */
export function createTerminalCalendar<State, Event, Configuration, Values, Options extends Configuration & CalendarStart>(
  options: Options,
  create: (options: Options, host: CalendarHost<TerminalKeyboardInput>) => TerminalTemporalResult<PortableCalendar<State, Event, Configuration, Values>>,
  toEvent: (input: TerminalKeyboardInput, state: NoInfer<State>, configuration: NoInfer<Configuration>) => NoInfer<Event> | null = () => null,
): TerminalTemporalResult<FacadeConnection<TerminalCalendarConnection<State, Event, Configuration & RequiredConfiguration, Values>>> {
  return createTerminalTemporalFacadeConnection(options, (connected: Options) => {
    const { referenceDate = currentReferenceDate(), onUpdate } = connected
    const created = create({ ...withRequiredRule(connected), referenceDate }, { toKey: toCalendarKey, unsupported: unsupportedKey })
    if (!created.ok) return created
    const terminal: TerminalConfiguration<Configuration & RequiredConfiguration> = { current: connected }
    return { ok: true, value: new TerminalCalendar<State, Event, Configuration & RequiredConfiguration, Values>(
      { controller: configuredWithRequired(created.value), ...(onUpdate && { onUpdate }) },
      (input, state) => toEvent(input, state, terminal.current), terminal,
    ) }
  })
}
