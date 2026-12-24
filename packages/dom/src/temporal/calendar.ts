import { type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import { createDOMTemporalController, createDOMTemporalFacadeConnection, type DOMTemporalController, type DOMTemporalResult } from './internal/temporal.result.js'
import type { RevisionSnapshot } from '@sectile/core/revision'
import {
  applyCalendarEvent,
  calendarID,
  createCalendarMonth,
  createCalendarWeek,
  createCalendarYear,
  isCalendarValueAvailable,
  tryCreateCalendarState,
  type CalendarCommand,
  type CalendarEvent,
  type CalendarMonthValue,
  type CalendarPolicies,
  type CalendarState,
} from '@sectile/temporal/calendar'
import { compareDateValues, parseDateValue, type DateValue } from '@sectile/temporal/date-field'
import {
  focusDatePickerEntry,
  getCalendarGridAttributes,
  setDatePickerCellAttributes,
} from './internal/date-picker-cell.js'
import { getCalendarGridKey, gridHasFocus, movesGridFocus, pickerInteractionIntent, picksShownDay, toCalendarGridEvent } from './internal/calendar-grid-input.js'
import { setInteractionAttributes } from '../interaction/interaction.attributes.js'
import { ConnectionListeners } from '../internal/connection-listeners.js'
import { currentReferenceDate } from './internal/reference-date.js'

export type {
  CalendarCommand,
  CalendarEvent,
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
  type CalendarCellAttributesOptions,
  type CalendarGridAttributesOptions,
} from './internal/date-picker-cell.js'
export {
  createCalendarListScroll,
  type CalendarListScroll,
  type CalendarListScrollOptions,
  type CalendarListScrollRange,
} from './internal/list-scroll.js'
export type { CalendarListLayout, CalendarListSizes } from '@sectile/temporal/calendar'
export { getCalendarGridKey } from './internal/calendar-grid-input.js'

export interface CalendarOptions {
  readonly defaultState?: CalendarState
  readonly root: HTMLElement
  readonly grid?: HTMLElement
  readonly policies?: CalendarPolicies
  readonly value?: DateValue | null
  readonly defaultValue?: DateValue | null
  readonly highlightedValue?: DateValue
  readonly defaultHighlightedValue?: DateValue
  readonly referenceDate?: DateValue
  readonly disabled?: boolean
  readonly readOnly?: boolean
  readonly required?: boolean
  readonly label?: string
  readonly onValueChange?: (value: DateValue | null) => void
  readonly onHighlightedValueChange?: (value: DateValue) => void
  readonly onUpdate?: () => void
}

export type CalendarValueChangeHandler = NonNullable<CalendarOptions['onValueChange']>
export type CalendarHighlightedValueChangeHandler = NonNullable<CalendarOptions['onHighlightedValueChange']>
export type CalendarUpdateHandler = NonNullable<CalendarOptions['onUpdate']>

export interface CalendarControlledValues {
  readonly value?: DateValue | null
  readonly highlightedValue?: DateValue
}

export interface CalendarConnection {
  getActive(): boolean
  suspend(): void
  resume(): void
  getSnapshot(): RevisionSnapshot<CalendarState>
  getMonth(): readonly (readonly DateValue[])[]
  getWeek(): readonly DateValue[]
  getYear(): readonly (readonly CalendarMonthValue[])[]
  syncControlledValues(values: CalendarControlledValues): DOMTemporalResult<RevisionSnapshot<CalendarState>>
  setCellAttributes(element: HTMLElement, value: DateValue): void
  handleEvent(event: CalendarEvent): boolean
  handleKeyboardEvent(event: KeyboardEvent): boolean
  focusCurrent(): void
  refresh(): void
  disconnect(): void
}

export function createCalendar(options: CalendarOptions): FacadeConnection<CalendarConnection> {
  return unwrap(tryCreateCalendar(options))
}

export function tryCreateCalendar(options: CalendarOptions): DOMTemporalResult<FacadeConnection<CalendarConnection>> {
  return createDOMTemporalFacadeConnection(options, constructCalendar)
}

function constructCalendar(options: CalendarOptions): DOMTemporalResult<CalendarConnection> {
  const controls = {
    value: options.value !== undefined,
    highlighted: options.highlightedValue !== undefined,
  }
  const requestedValue = controls.value ? options.value : options.defaultValue
  const requestedHighlight = controls.highlighted ? options.highlightedValue : options.defaultHighlightedValue
  const initial = tryCreateCalendarState({
    ...options.defaultState,
    referenceDate: options.referenceDate ?? currentReferenceDate(),
    ...(requestedValue === undefined ? {} : { value: requestedValue }),
    ...(requestedHighlight === undefined ? {} : { highlighted: requestedHighlight }),
    ...(requestedHighlight !== undefined && options.defaultState !== undefined && compareDateValues(requestedHighlight, options.defaultState.highlighted) !== 0 ? { view: { year: requestedHighlight.year, month: requestedHighlight.month } } : {}),
  })
  const runtime = createDOMTemporalController<CalendarState, CalendarEvent, CalendarCommand, CalendarCommand>({
    initial,
    reducer: (state, event) => applyCalendarEvent(state, event, {
      ...options.policies,
      ...(options.required === undefined ? {} : { required: options.required }),
    }),
    reconcile: (previous, proposed) => tryCreateCalendarState({
      value: controls.value ? previous.value : proposed.value,
      highlighted: controls.highlighted ? previous.highlighted : proposed.highlighted,
      view: controls.highlighted ? previous.view : proposed.view,
      viewMode: proposed.viewMode,
    }),
    notify: [
      (previous, proposed) => {
        if (compareNullable(previous.value, proposed.value) !== 0) options.onValueChange?.(proposed.value)
      },
      (previous, proposed) => {
        if (compareDateValues(previous.highlighted, proposed.highlighted) !== 0) options.onHighlightedValueChange?.(proposed.highlighted)
      },
    ],
    toEffect: (command) => command,
    interaction: options,
    interactionIntent: pickerInteractionIntent,
  })
  return runtime.ok
    ? { ok: true, value: new DOMCalendar(options, runtime.value, controls) }
    : runtime
}

class DOMCalendar implements CalendarConnection {
  readonly #options: CalendarOptions
  readonly #grid: HTMLElement
  readonly #runtime: DOMTemporalController<CalendarState, CalendarEvent, CalendarCommand>
  readonly #controls: { readonly value: boolean; readonly highlighted: boolean }
  #active = true
  #disconnected = false
  #focusGeneration = 0
  readonly #listeners = new ConnectionListeners()
  readonly #keydown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.isComposing) return
    if (this.handleKeyboardEvent(event)) event.preventDefault()
  }
  readonly #click = (event: MouseEvent): void => {
    if (!this.#active) return
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-calendar-id]') : null
    if (target === null || !this.#grid.contains(target)) return
    const parsed = parseDateValue(target.dataset['calendarId'] ?? '')
    if (parsed.ok) this.#handleEvent({ type: 'select', value: parsed.value }, true)
  }

  public constructor(
    options: CalendarOptions,
    runtime: DOMTemporalController<CalendarState, CalendarEvent, CalendarCommand>,
    controls: { readonly value: boolean; readonly highlighted: boolean },
  ) {
    this.#options = options
    this.#grid = options.grid ?? options.root
    this.#runtime = runtime
    this.#controls = controls
    try {
      this.#bindNative()
      this.#grid.setAttribute('role', 'grid')
      setInteractionAttributes(this.#grid, options, false, true)
      this.refresh()
    } catch (error) { this.disconnect(); throw error }
  }

  public getActive(): boolean { return this.#active }
  public suspend(): void {
    if (!this.#active) return
    this.#active = false; this.#focusGeneration += 1
    this.#listeners.remove()
    this.#options.onUpdate?.()
  }
  public resume(): void {
    if (this.#disconnected || this.#active) return
    this.#active = true
    try { this.#bindNative(); this.refresh(); this.#options.onUpdate?.() }
    catch (error) { try { this.suspend() } catch { /* Preserve the resumption failure. */ } throw error }
  }
  public getSnapshot(): RevisionSnapshot<CalendarState> { return this.#runtime.getSnapshot() }
  public getMonth(): readonly (readonly DateValue[])[] {
    return createCalendarMonth(this.getSnapshot().state.view, this.#options.policies?.weekStartsOn)
  }
  public getWeek(): readonly DateValue[] {
    return createCalendarWeek(this.getSnapshot().state.highlighted, this.#options.policies?.weekStartsOn)
  }
  public getYear(): readonly (readonly CalendarMonthValue[])[] {
    return createCalendarYear(this.getSnapshot().state.view.year)
  }
  public syncControlledValues(values: CalendarControlledValues): DOMTemporalResult<RevisionSnapshot<CalendarState>> {
    if (this.#controls.value !== (values.value !== undefined) || this.#controls.highlighted !== (values.highlightedValue !== undefined)) {
      return {
        ok: false,
        error: {
          class: 'construction',
          code: 'controlled-shape-mismatch',
          message: 'Controlled calendar values must preserve their construction-time shape.',
        },
      }
    }
    const state = this.getSnapshot().state
    const highlighted = this.#controls.highlighted ? values.highlightedValue as DateValue : state.highlighted
    const result = this.#runtime.replace(tryCreateCalendarState({
      value: this.#controls.value ? values.value as DateValue | null : state.value,
      highlighted,
      view: { year: highlighted.year, month: highlighted.month },
      viewMode: state.viewMode,
    }))
    if (result.ok) {
      this.refresh()
      this.#options.onUpdate?.()
    }
    return result
  }
  public setCellAttributes(element: HTMLElement, value: DateValue): void {
    const state = this.getSnapshot().state
    element.dataset['calendarId'] = calendarID(value)
    setDatePickerCellAttributes(element, {
      selected: state.value !== null && compareDateValues(state.value, value) === 0,
      highlighted: compareDateValues(state.highlighted, value) === 0,
      available: isCalendarValueAvailable(value, this.#options.policies),
      rootDisabled: this.#options.disabled,
    })
  }
  public handleEvent(event: CalendarEvent): boolean { return this.#handleEvent(event, gridHasFocus(this.#grid)) }
  #handleEvent(event: CalendarEvent, gridFocused: boolean): boolean {
    const result = this.#runtime.handle(event)
    if (!result.ok) return false
    this.refresh()
    this.#options.onUpdate?.()
    if (this.#active && movesGridFocus(event, { highlightChanged: result.commands.some((command) => command.type === 'highlight-changed'), gridFocused })) {
      const generation = this.#focusGeneration
      queueMicrotask(() => { if (this.#active && generation === this.#focusGeneration) focusDatePickerEntry(this.#grid, { preventScroll: picksShownDay(event) }) })
    }
    return true
  }
  public handleKeyboardEvent(event: KeyboardEvent): boolean {
    if (!this.#active) return false
    const semantic = toCalendarGridEvent(event, getCalendarGridKey(event, this.#grid))
    return semantic !== null && this.#handleEvent(semantic, true)
  }
  public focusCurrent(): void {
    if (this.#active) focusDatePickerEntry(this.#grid)
  }
  public refresh(): void {
    if (this.#disconnected) return
    const state = this.getSnapshot().state
    const attributes = getCalendarGridAttributes({
      highlightedAvailable: isCalendarValueAvailable(state.highlighted, this.#options.policies),
      ...(this.#options.disabled === undefined ? {} : { disabled: this.#options.disabled }),
      ...(this.#options.label === undefined ? {} : { label: this.#options.label }),
    })
    // An omitted label keeps the author's grid name; a root label is the documented accessible name.
    const label = attributes['aria-label']
    if (label !== undefined) this.#grid.setAttribute('aria-label', String(label))
    this.#grid.tabIndex = attributes['tabindex'] as number
    this.#grid.querySelectorAll<HTMLElement>('[data-calendar-id]').forEach((element) => {
      const parsed = parseDateValue(element.dataset['calendarId'] ?? '')
      if (parsed.ok) this.setCellAttributes(element, parsed.value)
    })
  }
  public disconnect(): void {
    if (this.#disconnected) return
    this.#disconnected = true; this.suspend()
  }
  #bindNative(): void {
    this.#listeners.add(this.#grid, 'keydown', this.#keydown); this.#listeners.add(this.#grid, 'click', this.#click)
  }
}

export function toCalendarEvent(input: Pick<KeyboardEvent, 'key' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>): CalendarEvent | null {
  return toCalendarGridEvent(input)
}

function compareNullable(left: DateValue | null, right: DateValue | null): number {
  return left === null ? right === null ? 0 : -1 : right === null ? 1 : compareDateValues(left, right)
}
