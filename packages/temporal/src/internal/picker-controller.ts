/** A calendar or a picker without a screen. Its owner may hold the value, the highlight and whether the picker is open. */
import type { InteractionStateInput } from '@sectile/core/interaction'
import {
  createConfiguredController,
  type ConfiguredController,
  type ConfiguredRuntime,
  type ControlHost,
  type PreviewedController,
} from '@sectile/core/owned-controller'
import type { Result } from '@sectile/core/result'
import type { MachineUpdate, RevisionSnapshot } from '@sectile/core/revision'
import type { TemporalErrorCode, TemporalResult } from '../error.js'
import { tryCreateDateValue, type DateValue } from '../values/date.js'
import { readCalendarCell, shownCellUnit, type CalendarCell, type CalendarCellRules, type CalendarCellUnit } from './calendar-cells.js'
import { calendarKeyEvent, type CalendarKey } from './calendar-keys.js'
import type { CalendarDateValue, CalendarPolicies } from './calendar-policies.js'
import type { CalendarUnit } from './calendar-search.js'
import { calendarUnitPolicies, sameDate, type CalendarEvent, type CalendarState, type CalendarViewMode } from './calendar-transition.js'
import type { FieldEvent } from './field-transition.js'
import { ok } from './foundation.js'
import { createMachineUpdate } from './machine.js'
import { pickerIntent, type DatePickerState } from './picker-transition.js'

/** What the owner of a calendar holds now. Each value is given exactly when the calendar was created with it. */
export interface CalendarValues<Value> {
  readonly value?: Value | null
  readonly highlightedValue?: DateValue
}

/** What the owner of a picker holds now. Each value is given exactly when the picker was created with it. */
export interface PickerValues<Value> extends CalendarValues<Value> {
  readonly open?: boolean
}

export interface CalendarListeners<Value> {
  readonly defaultValue?: Value | null
  /** Defaults to the first day of the value, and without a value to the reference date. */
  readonly defaultHighlightedValue?: DateValue
  readonly defaultViewMode?: CalendarViewMode
  /** The day that a calendar without a value starts at. */
  readonly referenceDate?: DateValue
  readonly onValueChange?: (value: Value | null) => void
  /** Runs for a highlight that a person moves, and for one that follows a value of the owner. */
  readonly onHighlightedValueChange?: (value: DateValue) => void
}

export interface PickerListeners<Value> extends CalendarListeners<Value> {
  readonly defaultOpen?: boolean
  readonly onOpenChange?: (open: boolean) => void
}

/** What a host adds to a calendar: how it reads its keys. */
export interface CalendarHost<Input> extends Pick<ControlHost<Input, never, never, never>, 'unsupported'> {
  /** The key of the calendar that an input stands for. `close` leaves a picker. Null for an input that means nothing here. */
  readonly toKey: (input: Input) => CalendarKey | 'close' | null
}

/** What a key does in a text field of a picker. */
export type PickerFieldKeyEvent = Exclude<FieldEvent<never>, { readonly type: 'set-value' }>

/** What a host adds to a picker: how it reads its keys, and what it knows about the popup. */
export interface PickerHost<Input> extends CalendarHost<Input> {
  /** What an input does in a text field of the picker. Without it the fields take no keys. */
  readonly toFieldEvent?: ((input: Input) => PickerFieldKeyEvent | null) | undefined
  /** Refuses an open state that the host has no room for, before the picker takes the state. */
  readonly admit?: ((open: boolean) => Result<unknown>) | undefined
  /** Whether somebody refused the change of the open state that the running event makes. The rest of the event stands. */
  readonly keepsOpen?: (() => boolean) | undefined
}

/** What a calendar shows, whichever value belongs to it. A calendar that is part of a page is never open. */
export interface PickerCalendar extends Pick<CalendarState, 'highlighted' | 'view' | 'viewMode'> {
  readonly open?: boolean
}

/** The events that name a cell of a calendar. */
export type CalendarCellEvent<Event = CalendarEvent> = Extract<Event, { readonly type: 'select' | 'select-date' | 'select-month' }>

export interface PickerControl<Configuration, State, Event, Input, Values extends object, CellEvent = Event>
  extends ConfiguredController<Configuration, State, Event, Input, never, Values, TemporalErrorCode>,
    PreviewedController<State, Event, TemporalErrorCode> {
  /** The year that the pages of twelve years are made around, for `createYearPickerPage`. */
  readonly referenceYear: number
  /** What the calendar shows now. */
  getCalendar(): PickerCalendar
  /** What the cells stand for that the calendar shows now: its days, or the months or the years of a page. */
  getCellUnit(): CalendarCellUnit
  /** The day that the weeks of the calendar start on, for `createCalendarMonth` and `createCalendarWeek`. */
  getWeekStart(): NonNullable<CalendarPolicies['weekStartsOn']>
  /**
   * What the calendar says about one of its cells: a day, or the month or the year that a day stands for. Without `cell`
   * it is one of the cells that the calendar shows now.
   */
  readCell(date: CalendarDateValue, cell?: CalendarCellUnit): CalendarCell
  /** What a press on a cell means: it picks the cell, or it shows the days of a month that is no value itself. */
  cellEvent(date: DateValue, cell?: CalendarCellUnit): CellEvent
  /**
   * Starts anew from the defaults, or from the values that are given, as the reset of a form does. Texts and ranges that
   * are not complete are given up.
   */
  reset(values?: Values & { readonly referenceDate?: DateValue }): Result<RevisionSnapshot<State>, TemporalErrorCode>
}

/** The part that the states of all calendars and pickers have in common. */
export interface PickerState<Value> {
  readonly value: Value | null
  readonly anchor?: DateValue | null
}

/** Where a calendar starts. */
export interface PickerStart<Value> {
  readonly value: Value | null
  readonly referenceDate?: DateValue
  readonly calendar: Partial<DatePickerState>
}

/** What makes one kind of picker out of the parts that all of them share. */
export interface PickerMachine<Configuration, State extends PickerState<Value>, Event, Value, CellEvent = CalendarCellEvent> {
  readonly name: string
  readonly unit: CalendarUnit
  /** Whether the state has its calendar in a part of its own. */
  readonly nested: boolean
  /** Checks the rules, and gives the ones of the calendar. */
  readonly rules: (configuration: Configuration) => TemporalResult<CalendarPolicies>
  /** Creates a state, or the same state with another value. A calendar that is no part of its own is given flat. */
  readonly create: (configuration: Configuration, input: Partial<State> & Partial<PickerStart<Value>>) => TemporalResult<State>
  readonly apply: (configuration: Configuration, state: State, event: Event) => TemporalResult<MachineUpdate<State, never>>
  /** The proposed state with the value from before, and with everything that belongs to that value. */
  readonly hold: (previous: State, proposed: State) => State
  /** The days that a value names, from the first to the last. */
  readonly days: (value: Value) => readonly DateValue[]
  readonly same: (left: Value, right: Value) => boolean
  /** The event that picks a day, or the period that it names. */
  readonly pick: (value: DateValue) => CellEvent
}

/** What a picker lets its text fields know and do. */
export interface PickerAccess<Configuration, State, Event> {
  readonly configuration: () => Configuration
  readonly state: () => State
  /** Whether the picker would take an event. Nothing changes. */
  readonly admits: (event: Event) => TemporalResult<unknown>
  readonly send: (event: Event) => void
  /** Whether the owner was asked for another value and has not answered yet. */
  readonly waits: () => boolean
}

export interface PickerPartChange<Event> {
  /** Whether other rules are in place. */
  readonly configured: boolean
  /** Whether the picker started anew. */
  readonly restarted: boolean
  /** The event that led here, unless a field has sent it. */
  readonly event: Event | undefined
}

/** A text field that belongs to a picker. */
export interface PickerPartLink<Event, Controller> {
  /** The controller of the field, which exists once somebody has asked for it. */
  readonly controller: () => Controller
  /** Shows what the picker holds now, before the application hears of it. */
  readonly follow: (change: PickerPartChange<Event>) => void
  /** Hears that the owner has said what it holds, also when that is what it held before. */
  readonly answer: () => void
}

/** Whether the text of a part can show a state. */
export type PickerPartCheck<State> = (state: State) => TemporalResult<unknown>

/** A text that shows a part of the value of a picker. One without a link only shows it. */
export interface PickerPart<Configuration, State, Event, Controller = unknown> {
  readonly prepare: (configuration: Configuration) => TemporalResult<PickerPartCheck<State>>
  readonly link?: (picker: PickerAccess<Configuration, State, Event>, host: PickerHost<unknown>) => PickerPartLink<Event, Controller>
}

type PickerParts<Configuration, State, Event> = Readonly<Record<string, PickerPart<Configuration, State, Event>>>

interface PickerSetup<Configuration, State> {
  readonly configuration: Configuration
  readonly rules: CalendarCellRules
  readonly checks: readonly PickerPartCheck<State>[]
}

export interface CreatedPicker<Configuration, State, Event, Input, Value, CellEvent, Parts> {
  readonly controller: PickerControl<Configuration, State, Event, Input, PickerValues<Value>, CellEvent>
  readonly fields: { readonly [Name in keyof Parts]: Parts[Name] extends PickerPart<never, never, never, infer Controller> ? Controller : never }
}

export function createPickerController<
  Configuration extends InteractionStateInput, State extends PickerState<Value>, Event extends string | { readonly type: string },
  Input, Value, CellEvent, Parts extends PickerParts<Configuration, State, Event> = Record<never, never>,
>(
  machine: PickerMachine<Configuration, State, Event, Value, CellEvent>,
  options: Configuration & PickerValues<NoInfer<Value>> & PickerListeners<NoInfer<Value>>,
  { host, parts = {} as Parts }: { readonly host: PickerHost<Input>; readonly parts?: Parts },
): TemporalResult<CreatedPicker<Configuration, State, Event, Input, Value, CellEvent, Parts>> {
  type Setup = PickerSetup<Configuration, State>
  type Values = PickerValues<Value>
  const { name, unit, nested } = machine, { toKey, unsupported, admit, keepsOpen } = host
  const controlled = { value: options.value !== undefined, highlightedValue: options.highlightedValue !== undefined, open: options.open !== undefined }
  const calendarOf = (state: State): CalendarState & { readonly open?: boolean } =>
    (nested ? (state as unknown as { readonly calendar: DatePickerState }).calendar : state) as unknown as DatePickerState
  const withCalendar = (state: State, change: Partial<DatePickerState>): State => Object.freeze(nested
    ? { ...state, calendar: Object.freeze({ ...calendarOf(state), ...change }) } : { ...state, ...change })
  const same = (left: Value | null, right: Value | null): boolean =>
    left === right || (left !== null && right !== null && machine.same(left, right))

  /** The value that the owner was asked for and has not answered yet. */
  let asked: { readonly value: Value | null } | undefined
  /** The event that a text field has sent last. */
  let typed: Event | undefined
  let accepted: Event | undefined
  let restart: { readonly referenceDate: DateValue | undefined } | undefined, restarted = false
  let referenceYear = 1
  const links: PickerPartLink<Event, unknown>[] = []

  const checkOpen = (state: State): TemporalResult<State> => {
    const room = admit?.(calendarOf(state).open === true)
    return room?.ok === false ? room : ok(state)
  }
  const checkTexts = (checks: readonly PickerPartCheck<State>[], state: State): TemporalResult<State> => {
    for (const check of checks) {
      const written = check(state)
      if (!written.ok) return written
    }
    return ok(state)
  }
  const start = (
    { configuration, checks }: Setup, { value = options.defaultValue ?? null, highlightedValue = options.defaultHighlightedValue, open = options.defaultOpen }: Values,
    referenceDate: DateValue | undefined,
  ): TemporalResult<State> => {
    const calendar: Partial<DatePickerState> = {
      ...(highlightedValue && { highlighted: highlightedValue }), ...(options.defaultViewMode && { viewMode: options.defaultViewMode }), ...(open !== undefined && { open }),
    }
    const state = machine.create(configuration, {
      value, ...(referenceDate && { referenceDate }), ...(nested ? { calendar } : calendar),
    } as Partial<State> & PickerStart<Value>)
    const written = state.ok ? checkTexts(checks, state.value) : state
    return written.ok ? checkOpen(written.value) : written
  }
  const propose = ({ configuration, checks }: Setup, state: State, event: Event): TemporalResult<MachineUpdate<State, never>> => {
    const update = machine.apply(configuration, state, event)
    if (!update.ok || update.value.state === state) return update
    const written = checkTexts(checks, update.value.state)
    return written.ok ? update : written
  }
  /** The state with what the owner holds now. */
  const take = ({ configuration, checks }: Setup, state: State, { value: given = state.value, highlightedValue, open }: Values): TemporalResult<State> => {
    const renewed = machine.create(configuration, { ...state, value: given })
    if (!renewed.ok) return renewed
    const { value, anchor = null } = renewed.value, stays = same(value, state.value)
    let next = stays && sameDate(anchor, state.anchor ?? null) ? state : renewed.value
    // The calendar goes to a value that somebody else has chosen, or the next pick would take that value back.
    const chosen = given !== state.value && value !== null && anchor === null && !stays && !(asked !== undefined && same(value, asked.value))
    const day = highlightedValue ?? (chosen ? machine.days(value)[0] : undefined), calendar = calendarOf(next)
    if (day !== undefined && !sameDate(day, calendar.highlighted)) {
      const highlighted = tryCreateDateValue(day.year, day.month, day.day)
      if (!highlighted.ok) return highlighted
      next = withCalendar(next, { highlighted: highlighted.value, view: Object.freeze({ year: day.year, month: day.month }) })
    }
    if (open !== undefined && open !== calendar.open) next = withCalendar(next, { open })
    const written = checkTexts(checks, next)
    return written.ok ? checkOpen(next) : written
  }

  const created: TemporalResult<ConfiguredRuntime<Configuration, Setup, State, Event, Input, never, Values, TemporalErrorCode>> =
  createConfiguredController<Configuration, Setup, State, Event, never, Input, never, Values, TemporalErrorCode>({
    name,
    prepare: (configuration) => {
      const policies = machine.rules(configuration)
      if (!policies.ok) return policies
      const checks: PickerPartCheck<State>[] = []
      for (const part of Object.values(parts)) {
        const check = part.prepare(configuration)
        if (!check.ok) return check
        checks.push(check.value)
      }
      const { weekStartsOn = 1 } = policies.value
      return ok({ configuration, checks, rules: { unit, weekStartsOn, offered: calendarUnitPolicies(policies.value, unit) } })
    },
    create: (setup) => start(setup, options, options.referenceDate),
    values: {
      value: {
        controlled: controlled.value,
        read: ({ value }) => value as Exclude<Value, undefined> | null,
        same,
        notify: (value) => { options.onValueChange?.(value) },
        // Another first day of the week gives a week another name.
        follows: true,
        // A field shows what a person proposed before the owner has answered.
        writes: (event) => event === typed,
      },
      highlightedValue: {
        controlled: controlled.highlightedValue,
        read: (state) => calendarOf(state).highlighted,
        same: sameDate,
        notify: (value) => { options.onHighlightedValueChange?.(value) },
        follows: true,
      },
      open: {
        controlled: controlled.open,
        read: (state) => calendarOf(state).open === true,
        notify: (open) => { if (keepsOpen?.() !== true) options.onOpenChange?.(open) },
      },
    },
    intent: (event, state) => pickerIntent(event, { open: calendarOf(state).open === true }, unit),
    // Escape means nothing to a picker that is closed, or to a calendar that is part of a page.
    refine: (event, state) => event === 'close' && calendarOf(state).open !== true ? null : event,
    apply: propose,
    reconcile: (_setup, previous, proposed, event) => {
      const asks = controlled.value && proposed.value !== previous.value
      const before = calendarOf(previous), after = calendarOf(proposed)
      const stays = controlled.highlightedValue && !sameDate(before.highlighted, after.highlighted)
      const open = controlled.open || keepsOpen?.() === true ? before.open : after.open
      const held = asks ? machine.hold(previous, proposed) : proposed
      const kept = checkOpen(!stays && open === after.open ? held : withCalendar(held, {
        ...(stays && { highlighted: before.highlighted, view: before.view }), ...(open !== undefined && { open }),
      }))
      if (!kept.ok) return kept
      if (asks || (asked !== undefined && event === typed)) asked = { value: proposed.value }
      accepted = event
      return kept
    },
    synchronize: (setup, state, values) => {
      const fresh = restart
      restart = undefined
      const next = fresh === undefined ? take(setup, state, values) : start(setup, values, fresh.referenceDate)
      if (!next.ok) return next
      restarted = fresh !== undefined
      // An owner that says what it holds has answered, also when that is what it held before.
      asked = undefined
      return createMachineUpdate(next.value)
    },
  }, options, {
    toEvent: (input, state) => {
      const key = toKey(input)
      return (key === null || key === 'close' ? key : calendarKeyEvent(key, calendarOf(state), { unit, referenceYear })) as Event | null
    },
    toEffect: (command: never) => command,
    unsupported,
  })
  if (!created.ok) return created
  const { controller: { search: _search, ...controller }, setup } = created.value
  const present = (): State => controller.getSnapshot().state
  const getCellUnit = (): CalendarCellUnit => shownCellUnit(unit, calendarOf(present()).viewMode)
  referenceYear = calendarOf(present()).highlighted.year

  const access: PickerAccess<Configuration, State, Event> = {
    configuration: () => setup().configuration,
    state: present,
    admits: (event) => propose(setup(), present(), event),
    send: (event) => {
      typed = event
      controller.handleEvent(event)
    },
    waits: () => asked !== undefined,
  }
  const fields = {}
  for (const [part, { link }] of Object.entries(parts)) {
    if (link === undefined) continue
    const linked = link(access, host as PickerHost<unknown>)
    links.push(linked)
    Object.defineProperty(fields, part, { enumerable: true, get: linked.controller })
  }
  if (links.length > 0) {
    let shown = setup()
    controller.follow(() => {
      const change = { configured: setup() !== shown, restarted, event: accepted === typed ? undefined : accepted }
      shown = setup()
      restarted = false
      accepted = undefined
      for (const linked of links) linked.follow(change)
    })
  }
  return ok({
    fields: Object.freeze(fields) as CreatedPicker<Configuration, State, Event, Input, Value, CellEvent, Parts>['fields'],
    controller: {
      ...controller,
      referenceYear,
      getCalendar: () => calendarOf(present()),
      getCellUnit,
      getWeekStart: () => setup().rules.weekStartsOn,
      readCell: (date, cell = getCellUnit()) => {
        const state = present(), { value, anchor = null } = state, { highlighted } = calendarOf(state)
        return readCalendarCell(date, cell, { state: { days: value === null ? [] : machine.days(value), anchor, highlighted }, rules: setup().rules })
      },
      cellEvent: (date, cell = getCellUnit()) => {
        if (cell !== 'month' || unit === 'month') return machine.pick(date)
        const { year, month } = date, shown: CalendarCellEvent = { type: 'select-month', value: { year, month } }
        return shown as CellEvent
      },
      syncControlledValues: (values) => {
        const taken = controller.syncControlledValues(values)
        if (taken.ok) for (const linked of links) linked.answer()
        return taken
      },
      reset: (values) => {
        const { referenceDate = options.referenceDate, ...given } = values ?? {}
        restart = { referenceDate }
        const taken = controller.configure(setup().configuration, given)
        restart = undefined
        return taken
      },
    },
  })
}
