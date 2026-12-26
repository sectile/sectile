/** The grid of a calendar: what it and its cells say, the keys that move in it, and where its focus goes. */
import { ControllerView } from '@sectile/core/adapter-runtime'
import type { InteractionState, InteractionStateInput } from '@sectile/core/interaction'
import type { RevisionResult, RevisionSnapshot } from '@sectile/core/revision'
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
import { compareDateValues, type DateValue } from '@sectile/temporal/date-field'
import { findDelegatedElement } from '../../identity/delegated-event.js'
import { projectAccessibleLabel, writeAttributes, writeTabIndex } from '../../interaction/interaction.attributes.js'
import { ownsKey, unsupportedKey, usesKey, type KeyboardInput } from '../../interaction/keyboard.js'
import { ConnectionListeners, startConnection } from '../../internal/connection-listeners.js'
import { holdsFocus, watchFocusTurn } from '../../internal/focus-loss.js'
import { withPageConfiguration, withRequiredPolicy, type PageConfiguration, type PageConfigured } from '../../internal/page-configuration.js'
import { focusElement } from '../../overlay/focus.js'
import { currentReferenceDate } from './reference-date.js'
import type { DOMTemporalResult } from './temporal.result.js'

/** What the page knows of a calendar beside its rules. */
export interface CalendarPageConfiguration {
  /** Takes the place of `required` in the policies. */
  readonly required?: boolean
  /** Names the calendar. An element that has a name of its own keeps it. */
  readonly label?: string
}

/** What a grid reads of the configuration. The policies of a kind of calendar can have more in them. */
export interface CalendarGridConfiguration extends InteractionStateInput, CalendarPageConfiguration {
  readonly policies?: Pick<CalendarPolicies, 'required'>
}

export interface CalendarKeyInput extends KeyboardInput {
  readonly shiftKey?: boolean
}

export type CalendarGridEvent = string | { readonly type: string }

/** What a calendar knows of its cells, for its attributes. */
export interface CalendarGridReader {
  readonly configuration: CalendarPageConfiguration
  /** Whether several cells can belong to the value, as the days of a week or of a range do. */
  readonly multiselectable: boolean
  getInteraction(): InteractionState
  getCalendar(): PickerCalendar
  getCellUnit(): CalendarCellUnit
  readCell(date: CalendarDateValue, cell?: CalendarCellUnit): CalendarCell
}

/** The control behind a grid. */
export interface CalendarGridController extends CalendarGridReader {
  readonly configuration: CalendarGridConfiguration
  cellEvent(date: DateValue, cell?: CalendarCellUnit): CalendarGridEvent
  configure(configuration: object, values?: object): DOMTemporalResult<unknown>
  follow(listener: () => void): () => void
  getWeekStart(): NonNullable<CalendarPolicies['weekStartsOn']>
  getSnapshot(): RevisionSnapshot<unknown>
  handleEvent(event: CalendarGridEvent): RevisionResult<unknown, unknown, TemporalErrorCode>
  handleKeyboardInput(input: CalendarKeyInput): RevisionResult<unknown, unknown, TemporalErrorCode>
  syncControlledValues(values: object): DOMTemporalResult<unknown>
}

export interface CalendarGridOptions<Controller> {
  readonly controller: Controller
  readonly grid: HTMLElement
  readonly onUpdate?: () => void
}

/** The month or the year of a cell, or the day that one stands for. */
export type CalendarCellDate = CalendarDateValue | { readonly year: number; readonly month?: number }

export interface CalendarGridConnection<State, Event, Configuration, Values, Cell extends CalendarCellDate = CalendarDateValue> {
  getSnapshot(): RevisionSnapshot<State>
  /** The weeks that show the month in view, with the days of its neighbors that fill them. */
  getMonth(): readonly (readonly CalendarDateValue[])[]
  /** The week of the highlighted day. */
  getWeek(): readonly CalendarDateValue[]
  /** The months of the year in view, three in a row. */
  getYear(): readonly (readonly CalendarMonthValue[])[]
  syncControlledValues(values: Values): DOMTemporalResult<RevisionSnapshot<State>>
  /** Puts other rules and names in the place of the old ones, together with the values that belong to them. */
  configure(configuration: Configuration, values?: Values): DOMTemporalResult<RevisionSnapshot<State>>
  /**
   * Gives a cell its element, which is written again whenever the cell changes. `cell` says what the date stands for.
   * Without it the element is one of the cells that the calendar shows now.
   */
  setCellAttributes(element: HTMLElement, date: Cell, cell?: CalendarCellUnit): void
  /** Lets go of an element that stays in the page and is no cell any more. */
  releaseCell(element: HTMLElement): void
  handleEvent(event: Event): boolean
  /** Whether the calendar used the key, so the browser must not act on it as well. */
  handleKeyboardEvent(event: KeyboardEvent): boolean
  /** Focuses the highlighted cell, at once or as soon as the page shows it. */
  focusCurrent(): void
  /** Writes every element again, after something else wrote to one of them. */
  refresh(): void
  disconnect(): void
}

/** The key of a calendar that an input stands for. A key with a modifier belongs to the page. */
export function toCalendarKey({ key, altKey, ctrlKey, metaKey, shiftKey }: CalendarKeyInput): CalendarKey | 'close' | null {
  if (altKey === true || ctrlKey === true || metaKey === true) return null
  switch (key) {
    case 'ArrowLeft': return 'left'
    case 'ArrowRight': return 'right'
    case 'ArrowUp': return 'up'
    case 'ArrowDown': return 'down'
    case 'Home': return 'start'
    case 'End': return 'end'
    case 'PageUp': return shiftKey === true ? 'shift-page-up' : 'page-up'
    case 'PageDown': return shiftKey === true ? 'shift-page-down' : 'page-down'
    case 'Enter': case ' ': return 'select'
    case 'Escape': return 'close'
    default: return null
  }
}

/** The configuration of a calendar with everything that its rules need where they look for it, and a day to start at. */
export function calendarRulesOf<Options extends CalendarGridConfiguration & { readonly referenceDate?: DateValue }>(options: Options): Options {
  return { ...withRequiredPolicy(options), referenceDate: options.referenceDate ?? currentReferenceDate() }
}

/** A calendar without a screen, as Temporal has it. */
export type PortableCalendar = Omit<CalendarGridController, 'configuration' | 'multiselectable'>

/** A calendar with everything that a page knows of it. */
export type PageCalendar<Portable extends PortableCalendar, Configuration> =
  & Omit<Portable, 'configure'>
  & PageConfigured<Configuration, Parameters<Portable['syncControlledValues']>[0], ReturnType<Portable['getSnapshot']>, TemporalErrorCode>
  & { readonly multiselectable: boolean }

/** Adds what a page knows of a calendar to the calendar. */
export function createPageCalendar<Portable extends PortableCalendar, Options extends CalendarGridConfiguration & { readonly referenceDate?: DateValue }>(
  options: Options, create: (options: Options, host: CalendarHost<CalendarKeyInput>) => DOMTemporalResult<Portable>, multiselectable = false,
): DOMTemporalResult<PageCalendar<Portable, Options>> {
  const page: PageConfiguration<CalendarGridConfiguration> = { current: options }
  const created = create(calendarRulesOf(options), { toKey: toCalendarKey, unsupported: unsupportedKey })
  if (!created.ok) return created
  const { value: controller } = created
  return { ok: true, value: withPageConfiguration({
    ...controller, configure: (next: CalendarGridConfiguration, values?: object) => controller.configure(withRequiredPolicy(next), values),
  }, page, { multiselectable }) as unknown as PageCalendar<Portable, Options> }
}

/** The attributes of an element, and whether Tab stops at it. */
interface Presentation {
  readonly attributes: Readonly<Record<string, string | undefined>>
  readonly tabIndex: 0 | -1
}

/** What the grid of a calendar says about itself. Tab stops at it when the highlighted cell cannot be reached. */
export function getCalendarGridAttributes(controller: CalendarGridReader): Readonly<Record<string, string | number | undefined>> {
  const { attributes, tabIndex: tabindex } = presentGrid(controller)
  return Object.freeze({ ...attributes, tabindex })
}

/** What a cell of a calendar says about itself. Without `cell` it is one of the cells that the calendar shows now. */
export function getCalendarCellAttributes(
  controller: CalendarGridReader, date: CalendarCellDate, cell?: CalendarCellUnit,
): Readonly<Record<string, string | number | undefined>> {
  const { attributes, tabIndex: tabindex } = presentCell(controller, firstDayOf(date), cell)
  return Object.freeze({ ...attributes, tabindex })
}

function firstDayOf(date: CalendarCellDate): CalendarDateValue { return 'day' in date ? date : { month: 1, day: 1, ...date } }

function presentGrid(controller: CalendarGridReader): Presentation {
  const { disabled, readOnly } = controller.getInteraction()
  return { attributes: {
    role: 'grid',
    'aria-label': controller.configuration.label,
    'aria-multiselectable': controller.multiselectable ? 'true' : undefined,
    'aria-disabled': disabled ? 'true' : undefined,
    'aria-readonly': readOnly ? 'true' : undefined,
  }, tabIndex: disabled || controller.readCell(controller.getCalendar().highlighted).available ? -1 : 0 }
}

function presentCell(controller: CalendarGridReader, date: CalendarDateValue, unit: CalendarCellUnit | undefined): Presentation {
  const { selected, inRange, highlighted, available } = controller.readCell(date, unit), usable = available && !controller.getInteraction().disabled
  return { attributes: {
    role: 'gridcell',
    'aria-selected': String(selected || inRange),
    'aria-disabled': String(!usable),
    'data-unavailable': available ? undefined : '',
  }, tabIndex: usable && highlighted ? 0 : -1 }
}

interface GridCell {
  readonly date: CalendarDateValue
  readonly unit: CalendarCellUnit
}

type EventResult = ReturnType<CalendarGridController['handleEvent']>

/** What is known of an event while it runs. */
interface GridTurn {
  /** It comes from the grid, also when a renderer has already replaced the cell that had the focus. */
  readonly inside?: boolean
  readonly event?: CalendarGridEvent
}

interface FocusRequest {
  /** Whether the cell is also brought into view. One that was just pressed is there already. */
  readonly reveals: boolean
  /** Whether the focus is still where it was when it was asked for. */
  readonly allowed: () => boolean
}

const LABELS: WeakMap<HTMLElement, string> = /* @__PURE__ */ new WeakMap()

/** Every kind of calendar first creates what it needs itself, and then calls `connect` in its constructor. */
export abstract class DOMCalendarGrid<Controller extends CalendarGridController, Event extends CalendarGridEvent> {
  protected readonly controller: Controller
  protected readonly grid: HTMLElement
  protected readonly listeners: ConnectionListeners = new ConnectionListeners()
  readonly #view: ControllerView
  readonly #cells = new WeakMap<HTMLElement, GridCell>()
  /** What the elements show. */
  #shown: PickerCalendar
  #turn: GridTurn | undefined
  #focus: FocusRequest | undefined
  #focusQueued = false
  #connected = true

  protected constructor({ controller, grid, onUpdate }: CalendarGridOptions<Controller>) {
    this.controller = controller
    this.grid = grid
    this.#shown = controller.getCalendar()
    this.#view = new ControllerView(controller, () => { this.show() }, onUpdate)
  }

  protected connect(): void { startConnection(() => { this.start() }, () => { this.disconnect() }) }

  protected start(): void {
    this.bind()
    this.refresh()
  }

  protected get isConnected(): boolean { return this.#connected }
  /** Whether a person can use the grid. */
  protected get isActive(): boolean { return this.#connected }

  public getSnapshot(): ReturnType<Controller['getSnapshot']> { return this.controller.getSnapshot() as ReturnType<Controller['getSnapshot']> }
  public getMonth(): readonly (readonly CalendarDateValue[])[] { return createCalendarMonth(this.controller.getCalendar().view, this.controller.getWeekStart()) }
  public getWeek(): readonly CalendarDateValue[] { return createCalendarWeek(this.controller.getCalendar().highlighted, this.controller.getWeekStart()) }
  public getYear(): readonly (readonly CalendarMonthValue[])[] { return createCalendarYear(this.controller.getCalendar().view.year) }

  public syncControlledValues(values: Parameters<Controller['syncControlledValues']>[0]): ReturnType<Controller['syncControlledValues']> {
    return this.run(() => this.controller.syncControlledValues(values)) as ReturnType<Controller['syncControlledValues']>
  }

  public configure(configuration: Controller['configuration'], values?: Parameters<Controller['syncControlledValues']>[0]): ReturnType<Controller['configure']> {
    return this.run(() => this.controller.configure(configuration, values)) as ReturnType<Controller['configure']>
  }

  public setCellAttributes(element: HTMLElement, date: CalendarCellDate, unit: CalendarCellUnit = this.controller.getCellUnit()): void {
    if (!this.#connected) return
    const cell: GridCell = { date: firstDayOf(date), unit }
    this.#cells.set(element, cell)
    this.#projectCell(element, cell)
    // The page has just put the cell there that the focus is waiting for.
    this.#queueFocus()
  }

  public releaseCell(element: HTMLElement): void { this.#cells.delete(element) }

  public handleEvent(event: Event): boolean { return this.#connected && this.send(event).ok }

  /** Escape belongs to what is around the calendar: a popup, or the page. */
  public handleKeyboardEvent(event: KeyboardEvent): boolean {
    return this.isActive && event.key !== 'Escape' && usesKey(this.run(
      () => this.during(event, () => this.controller.handleKeyboardInput(readKey(event, this.grid))), { inside: true },
    ), event)
  }

  public focusCurrent(): void {
    if (!this.isActive) return
    this.#focus = { reveals: true, allowed: () => true }
    this.settleFocus()
  }

  public refresh(): void { if (this.#connected) this.project() }

  public disconnect(): void {
    this.#connected = false
    this.#focus = undefined
    this.#view.disconnect()
    this.listeners.remove()
  }

  protected send(event: Event, turn: GridTurn = {}, handle: () => EventResult = () => this.controller.handleEvent(event)): EventResult {
    return this.run(handle, { ...turn, event })
  }

  /** Runs what a native event of the grid does. */
  protected during<Outcome>(_event: UIEvent, step: () => Outcome): Outcome { return step() }

  protected run<Outcome>(step: () => Outcome, turn: GridTurn = {}): Outcome {
    const outer = this.#turn
    this.#turn = turn
    try { return this.#view.run(step) }
    finally {
      this.#turn = outer
      this.#queueFocus()
    }
  }

  /** Tells the application of other news than a new state. */
  protected tell(): void { this.#view.tell(true) }

  protected bind(): void {
    this.listeners.add(this.grid, 'keydown', this.#keydown)
    this.listeners.add(this.grid, 'click', this.#click)
  }

  /** Shows what the controller has now, before the application hears of it. */
  protected show(): void {
    const before = this.#shown, now = this.controller.getCalendar(), { inside = false, event } = this.#turn ?? {}
    this.#shown = now
    this.project()
    const moved = before.viewMode !== now.viewMode || compareDateValues(before.highlighted, now.highlighted) !== 0
    const pressed = event !== undefined && namesCell(event)
    // Typing a date or turning the page leaves the focus where the person is.
    if (moved ? inside || (event !== undefined && picks(event)) || holdsFocus(this.grid) : inside && pressed) this.requestFocus(!pressed)
  }

  /** Writes what the grid and its cells say. */
  protected project(): void {
    const { attributes: { 'aria-label': label, ...attributes }, tabIndex } = presentGrid(this.controller)
    writeAttributes(this.grid, attributes)
    writeTabIndex(this.grid, tabIndex)
    projectAccessibleLabel(this.grid, LABELS, () => label)
    for (const element of this.grid.querySelectorAll<HTMLElement>('[role="gridcell"]')) {
      const cell = this.#cells.get(element)
      if (cell !== undefined) this.#projectCell(element, cell)
    }
  }

  #projectCell(element: HTMLElement, { date, unit }: GridCell): void {
    const { attributes, tabIndex } = presentCell(this.controller, date, unit), disabled = attributes['aria-disabled'] === 'true'
    // Most cells stay as they are, and one that is not written keeps its styles.
    writeAttributes(element, attributes)
    writeTabIndex(element, tabIndex)
    if ('disabled' in element && element.disabled !== disabled) element.disabled = disabled
  }

  /** The element that Tab stops at. */
  protected entry(): HTMLElement | null {
    return this.grid.tabIndex === 0 ? this.grid : this.grid.querySelector<HTMLElement>('[role="gridcell"][tabindex="0"]')
  }

  protected get awaitsFocus(): boolean { return this.#focus !== undefined }
  /** Whether the grid can take the focus now. One that is not shown yet can take it later. */
  protected get acceptsFocus(): boolean { return true }

  protected requestFocus(reveals: boolean): void {
    this.#focus = { reveals: reveals || this.#focus?.reveals === true, allowed: watchFocusTurn(this.grid) }
    this.#queueFocus()
  }

  protected dropFocus(): void { this.#focus = undefined }

  #queueFocus(): void {
    // The application renders the cells of another month once it has heard of the change.
    if (this.#focus === undefined || this.#turn !== undefined || this.#focusQueued) return
    this.#focusQueued = true
    queueMicrotask(() => {
      this.#focusQueued = false
      this.settleFocus()
    })
  }

  /** Moves the focus that was asked for, or leaves it for the time when its cell is there. */
  protected settleFocus(): void {
    const request = this.#focus
    if (request === undefined || !this.acceptsFocus) return
    const entry = this.entry()
    if (entry === null) return
    this.#focus = undefined
    if (request.allowed()) this.focusEntry(entry, request.reveals)
  }

  protected focusEntry(entry: HTMLElement, reveals: boolean): void {
    if (reveals) entry.focus()
    else focusElement(entry)
  }

  readonly #keydown = (event: KeyboardEvent): void => {
    if (!ownsKey(event, this.grid, findDelegatedElement(event.target, this.grid, this.#cells))) return
    // A key counts as used also when a callback of the application fails.
    let used = true
    try { used = this.handleKeyboardEvent(event) } finally { if (used) event.preventDefault() }
  }

  readonly #click = (event: MouseEvent): void => {
    const element = event.defaultPrevented || !this.isActive ? null : findDelegatedElement(event.target, this.grid, this.#cells)
    if (element === null) return
    const { date, unit } = this.#cells.get(element)!, pressed = this.controller.cellEvent(date, unit) as Event
    this.send(pressed, { inside: true }, () => this.during(event, () => this.controller.handleEvent(pressed)))
  }
}

/** Whether an event picks something, or leads to the days of a month. */
export function picks(event: CalendarGridEvent): boolean { return typeOf(event).startsWith('select') }

/** Whether an event names the cell that it picks. The cell was pressed, so it is in view. */
function namesCell(event: CalendarGridEvent): boolean { return typeOf(event) === 'select' || typeOf(event) === 'select-date' }

function typeOf(event: CalendarGridEvent): string { return typeof event === 'string' ? event : event.type }

/** The arrows of a calendar point the way that its text runs. */
function readKey({ key, altKey, ctrlKey, metaKey, shiftKey }: KeyboardEvent, grid: HTMLElement): CalendarKeyInput {
  const mirrored = (key === 'ArrowLeft' || key === 'ArrowRight') && grid.ownerDocument?.defaultView?.getComputedStyle?.(grid).direction === 'rtl'
  return { key: mirrored ? key === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft' : key, altKey, ctrlKey, metaKey, shiftKey }
}

/** A calendar that is part of its page. */
class DOMCalendar<Controller extends CalendarGridController, Event extends CalendarGridEvent> extends DOMCalendarGrid<Controller, Event> {
  public constructor(options: CalendarGridOptions<Controller>) {
    super(options)
    this.connect()
  }
}

export function connectCalendarGrid<Event extends CalendarGridEvent, Controller extends CalendarGridController>(
  options: CalendarGridOptions<Controller>,
): DOMCalendarGrid<Controller, Event> {
  return new DOMCalendar(options)
}
