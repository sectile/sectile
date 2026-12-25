import { unwrap, type Result } from '@sectile/core/result'
import { createDOMTemporalController, createDOMTemporalFacadeConnection, type DOMTemporalController, type DOMTemporalResult } from './internal/temporal.result.js'
import type { RevisionSnapshot } from '@sectile/core/revision'
import { compareDateValues, type DateValue } from '@sectile/temporal/date-field'
import { formatDateTimeRange, formatDateTimeFieldValue, type DateTimeFieldFormat, type DateTimeRange } from '@sectile/temporal/date-time-field'
import { createCalendarMonth, createCalendarWeek, createCalendarYear, isCalendarValueAvailable, type CalendarMonthValue } from '@sectile/temporal/calendar'
import {
  applyDateTimeRangePickerEvent,
  tryCreateDateTimeRangePickerState,
  type DateTimeRangePickerCommand,
  type DateTimeRangePickerEvent,
  type DateTimeRangePickerPolicies,
  type DateTimeRangePickerState,
} from '@sectile/temporal/date-time-range-picker'
import { dateTimeCalendarPolicies } from '@sectile/temporal/date-time-picker'
export type { DateTimeRangePickerPolicies } from '@sectile/temporal/date-time-range-picker'
import { compareTimeValues, type TimeValue } from '@sectile/temporal/time-field'
import { type FacadeConnection } from '@sectile/core/adapter-runtime'
import { setInteractionAttributes } from '../interaction/interaction.attributes.js'
import {
  setDatePickerCellAttributes, setDatePickerCellID,
  setDatePickerGridFocusEntry,
} from './internal/date-picker-cell.js'
import { createDateField, type DateFieldConnection } from './date-field.js'
import { createTimeField, type TimeFieldConnection } from './time-field.js'
import { prepareInputs, type DraftPreparation } from '../text/draft-submission.js'
import { currentReferenceDate } from './internal/reference-date.js'
import { PickerOpenState, PickerPopup, pickerPopupElements, type PickerPopupAttachOptions, type PickerPopupElements, type PickerPopupLayer, type PickerPopupOptions } from './internal/picker-popup.js'
import { getCalendarGridKey, pickerInteractionIntent, toPickerGridEvent } from './internal/calendar-grid-input.js'
import { createChoicePopupHost } from '../choice/choice-popup.js'
import type { PopupEventCause, PopupOpenChangeHandler } from '../overlay/open-change.js'
export type { LayerCloseReason, PopupEventCause, PopupInputMethod, PopupOpenChangeDetails, PopupOpenChangeRequestDetails, PopupOpenChangeRequestHandler } from '../overlay/open-change.js'
import { detachedFieldState } from '../text/controlled-input.js'
import { PickerFieldRefusal, admitPickerTimes, pickerFieldBounds, pickerFieldFormat, preparePickerFieldState } from './internal/picker-field-options.js'
import type { DraftMessageOptions } from '../text/draft-validity.js'
import { tryCreateDateFieldState, reformatDateFieldState, type DateFieldState, type DateFieldFormat } from '@sectile/temporal/date-field'
import { tryCreateTimeFieldState, reformatTimeFieldState, type TimeFieldState, type TimeFieldFormat } from '@sectile/temporal/time-field'

export interface DateTimeRangePickerOptions extends PickerPopupOptions, DraftMessageOptions {
  readonly defaultState?: DateTimeRangePickerState
  readonly defaultFieldStates?: Readonly<{ startDate?: DateFieldState; endDate?: DateFieldState; startTime?: TimeFieldState; endTime?: TimeFieldState }>
  readonly startDateTimeInput?: HTMLInputElement
  readonly endDateTimeInput?: HTMLInputElement
  readonly startDateInput?: HTMLInputElement
  readonly endDateInput?: HTMLInputElement
  readonly startTimeInput?: HTMLInputElement
  readonly endTimeInput?: HTMLInputElement
  readonly format?: DateTimeFieldFormat | undefined
  readonly dateFormat?: DateFieldFormat | undefined
  readonly timeFormat?: TimeFieldFormat | undefined
  readonly policies?: DateTimeRangePickerPolicies
  readonly value?: DateTimeRange | null
  readonly defaultValue?: DateTimeRange | null
  readonly highlightedValue?: DateValue
  readonly defaultHighlightedValue?: DateValue
  readonly referenceDate?: DateValue
  readonly open?: boolean
  readonly defaultOpen?: boolean
  readonly disabled?: boolean
  readonly readOnly?: boolean
  readonly required?: boolean
  readonly label?: string
  readonly onValueChange?: (value: DateTimeRange | null) => void
  readonly onHighlightedValueChange?: (value: DateValue) => void
  readonly onOpenChange?: PopupOpenChangeHandler
  readonly onUpdate?: () => void
}

export type DateTimeRangePickerValueChangeHandler = NonNullable<DateTimeRangePickerOptions['onValueChange']>
export type DateTimeRangePickerHighlightedValueChangeHandler = NonNullable<DateTimeRangePickerOptions['onHighlightedValueChange']>
export type DateTimeRangePickerOpenChangeHandler = NonNullable<DateTimeRangePickerOptions['onOpenChange']>
export type DateTimeRangePickerUpdateHandler = NonNullable<DateTimeRangePickerOptions['onUpdate']>

export interface DateTimeRangePickerControlledValues {
  readonly value?: DateTimeRange | null
  readonly highlightedValue?: DateValue
  readonly open?: boolean
}

export interface DateTimeRangePickerConnection extends PickerPopupLayer {
  prepareSubmission(): DraftPreparation
  selectTime(value: TimeValue, endpoint?: 'start' | 'end'): boolean
  getSnapshot(): RevisionSnapshot<DateTimeRangePickerState>
  getFieldStates(): NonNullable<DateTimeRangePickerOptions['defaultFieldStates']>
  getMonth(): readonly (readonly DateValue[])[]
  getWeek(): readonly DateValue[]
  getYear(): readonly (readonly CalendarMonthValue[])[]
  syncControlledValues(values: DateTimeRangePickerControlledValues): DOMTemporalResult<RevisionSnapshot<DateTimeRangePickerState>>
  setCellAttributes(element: HTMLElement, value: DateValue): void
  handleEvent(event: DateTimeRangePickerEvent, cause?: PopupEventCause): boolean
  refresh(): void
  disconnect(): void
}

export function createDateTimeRangePicker(
  options: DateTimeRangePickerOptions,
): FacadeConnection<DateTimeRangePickerConnection> {
  return unwrap(tryCreateDateTimeRangePicker(options))
}

export function tryCreateDateTimeRangePicker(
  options: DateTimeRangePickerOptions,
): DOMTemporalResult<FacadeConnection<DateTimeRangePickerConnection>> {
  return createDOMTemporalFacadeConnection(options, construct)
}

function construct(options: DateTimeRangePickerOptions): DOMTemporalResult<DateTimeRangePickerConnection> {
  const fields = options.defaultFieldStates
  const startDate = preparePickerFieldState(fields?.startDate, options.dateFormat, tryCreateDateFieldState, reformatDateFieldState, Object.hasOwn(options, 'dateFormat')); if (!startDate.ok) return startDate
  const endDate = preparePickerFieldState(fields?.endDate, options.dateFormat, tryCreateDateFieldState, reformatDateFieldState, Object.hasOwn(options, 'dateFormat')); if (!endDate.ok) return endDate
  const startTime = preparePickerFieldState(fields?.startTime, options.timeFormat, tryCreateTimeFieldState, reformatTimeFieldState, Object.hasOwn(options, 'timeFormat')); if (!startTime.ok) return startTime
  const endTime = preparePickerFieldState(fields?.endTime, options.timeFormat, tryCreateTimeFieldState, reformatTimeFieldState, Object.hasOwn(options, 'timeFormat')); if (!endTime.ok) return endTime
  if (fields !== undefined) options = { ...options, defaultFieldStates: {
    ...(fields.startDate === undefined ? {} : { startDate: startDate.value }), ...(fields.endDate === undefined ? {} : { endDate: endDate.value }),
    ...(fields.startTime === undefined ? {} : { startTime: startTime.value }), ...(fields.endTime === undefined ? {} : { endTime: endTime.value }),
  } }
  const controls = {
    value: options.value !== undefined,
    highlighted: options.highlightedValue !== undefined,
    open: options.open !== undefined,
  }
  const requestedValue = controls.value ? options.value : options.defaultValue
  const requestedHighlight = controls.highlighted
    ? options.highlightedValue
    : options.defaultHighlightedValue
  const requestedOpen = controls.open ? options.open : options.defaultOpen
  const initial = tryCreateDateTimeRangePickerState({
    ...options.defaultState,
    referenceDate: options.referenceDate ?? currentReferenceDate(),
    ...(requestedValue === undefined ? {} : { value: requestedValue }),
    calendar: {
      ...options.defaultState?.calendar,
      ...(requestedHighlight === undefined ? {} : { highlighted: requestedHighlight }),
      ...(requestedHighlight !== undefined && options.defaultState !== undefined && compareDateValues(requestedHighlight, options.defaultState.calendar.highlighted) !== 0 ? { view: { year: requestedHighlight.year, month: requestedHighlight.month } } : {}),
      ...(requestedOpen === undefined ? {} : { open: requestedOpen }),
    },
  })
  const policies = Object.freeze({
    ...options.policies,
    ...(options.required === undefined ? {} : { required: options.required }),
  })
  const popup = new PickerOpenState(options.trigger, options.onOpenChangeRequest)
  const reduce: DateTimeRangePickerContext['reduce'] = (state, event) => {
    const result = applyDateTimeRangePickerEvent(state, event, policies)
    return result.ok && (compareTimeValues(state.startTime, result.value.state.startTime) !== 0
      || compareTimeValues(state.endTime, result.value.state.endTime) !== 0)
      ? admitRangePickerTimes(options, result, update => update.state) : result
  }
  const runtime = createDOMTemporalController<
    DateTimeRangePickerState,
    DateTimeRangePickerEvent,
    DateTimeRangePickerCommand,
    DateTimeRangePickerCommand
  >({
    initial: admitRangePickerTimes(options, initial, state => state),
    reducer: reduce,
    reconcile: (previous, proposed) => {
      const times = controls.value && (previous.value !== null || proposed.value !== null) ? previous : proposed
      return popup.admit(tryCreateDateTimeRangePickerState({
        value: controls.value ? previous.value : proposed.value,
        anchor: proposed.anchor,
        startTime: times.startTime,
        endTime: times.endTime,
        calendar: {
          ...proposed.calendar,
          highlighted: controls.highlighted
            ? previous.calendar.highlighted
            : proposed.calendar.highlighted,
          view: controls.highlighted ? previous.calendar.view : proposed.calendar.view,
          open: controls.open || popup.held ? previous.calendar.open : proposed.calendar.open,
        },
      }), readOpen)
    },
    notify: [
      (previous, proposed) => {
        if (rangeKey(previous.value) !== rangeKey(proposed.value)) options.onValueChange?.(proposed.value)
      },
      (previous, proposed) => {
        if (compareDateValues(previous.calendar.highlighted, proposed.calendar.highlighted) !== 0) {
          options.onHighlightedValueChange?.(proposed.calendar.highlighted)
        }
      },
      (previous, proposed) => {
        if (previous.calendar.open !== proposed.calendar.open && !popup.held) {
          options.onOpenChange?.(proposed.calendar.open, popup.cause.details(proposed.calendar.open))
        }
      },
    ],
    toEffect: (command) => command,
    interaction: options,
    interactionIntent: pickerInteractionIntent,
  })
  if (!runtime.ok) return runtime
  const picker = new DOMDateTimeRangePicker(options, runtime.value, { controls, reduce, popup })
  return { ok: true, value: Object.assign(picker, picker.layer()) }
}

function readOpen(state: DateTimeRangePickerState): boolean { return state.calendar.open }

interface DateTimeRangePickerContext {
  readonly controls: { value: boolean; highlighted: boolean; open: boolean }
  readonly reduce: (state: DateTimeRangePickerState, event: DateTimeRangePickerEvent) => ReturnType<typeof applyDateTimeRangePickerEvent>
  readonly popup: PickerOpenState
}

function admitRangePickerTimes<T>(options: DateTimeRangePickerOptions, result: DOMTemporalResult<T>, project: (value: T) => DateTimeRangePickerState): DOMTemporalResult<T> {
  const times = (value: T) => { const state = project(value); return [state.startTime, state.endTime] }
  return admitPickerTimes(admitPickerTimes(result, options.timeFormat, times),
    options.format?.time === options.timeFormat ? undefined : options.format?.time, times)
}

class DOMDateTimeRangePicker implements Omit<DateTimeRangePickerConnection, keyof ReturnType<PickerPopup['layer']>> {
  readonly options: DateTimeRangePickerOptions
  readonly runtime: DOMTemporalController<DateTimeRangePickerState, DateTimeRangePickerEvent, DateTimeRangePickerCommand>
  readonly controls: { value: boolean; highlighted: boolean; open: boolean }
  readonly #startTimeField: FacadeConnection<TimeFieldConnection> | null = null
  readonly #endTimeField: FacadeConnection<TimeFieldConnection> | null = null
  readonly #startDateField: FacadeConnection<DateFieldConnection> | null = null
  readonly #endDateField: FacadeConnection<DateFieldConnection> | null = null
  readonly #popup: PickerPopup
  readonly #openState: PickerOpenState
  readonly #reduce: DateTimeRangePickerContext['reduce']
  readonly #calendarPolicies: ReturnType<typeof dateTimeCalendarPolicies>
  readonly #refusal: PickerFieldRefusal
  #choice: { readonly value: TimeValue; readonly endpoint: 'start' | 'end' } | null = null
  #syncingFields = false
  #disconnected = false
  readonly #keydown = (event: KeyboardEvent): void => {
    const grid = this.#popup.elements?.grid
    if (grid === undefined || !this.getActive()) return
    const semantic = toPickerGridEvent(event, getCalendarGridKey(event, grid))
    if (semantic !== null) {
      event.preventDefault()
      this.handleEvent(semantic)
    }
  }
  readonly #click = (event: MouseEvent): void => {
    if (!this.getActive()) return
    const target = event.target instanceof Element
      ? event.target.closest<HTMLElement>('[data-date-picker-id]')
      : null
    const parts = target?.dataset['datePickerId']?.split('-').map(Number)
    if (target !== null && this.#popup.elements?.grid.contains(target) && parts?.length === 3) {
      this.handleEvent({
        type: 'select-date',
        value: { year: parts[0] as number, month: parts[1] as number, day: parts[2] as number },
      })
    }
  }

  public constructor(
    options: DateTimeRangePickerOptions,
    runtime: DOMTemporalController<DateTimeRangePickerState, DateTimeRangePickerEvent, DateTimeRangePickerCommand>,
    { controls, reduce, popup }: DateTimeRangePickerContext,
  ) {
    this.options = options
    this.runtime = runtime
    this.controls = controls
    this.#openState = popup
    this.#reduce = reduce
    this.#refusal = new PickerFieldRefusal(options.message)
    this.#calendarPolicies = options.policies === undefined ? undefined : dateTimeCalendarPolicies(options.policies)
    this.#popup = new PickerPopup(options, popup, {
      createHost: createChoicePopupHost, multiselectable: true,
      readOpen: () => this.getSnapshot().state.calendar.open, revision: () => this.getSnapshot().revision, getActive: () => this.getActive(),
      close: cause => { this.handleEvent('close', cause) }, forceClose: () => { this.runtime.handle('close') },
      toggle: () => { this.handleEvent('toggle') }, keydown: this.#keydown, click: this.#click,
      suspend: () => { this.#choice = null; for (const field of [this.#startDateField, this.#endDateField, this.#startTimeField, this.#endTimeField]) field?.suspend(); options.onUpdate?.() },
      resume: () => { for (const field of [this.#startDateField, this.#endDateField, this.#startTimeField, this.#endTimeField]) field?.resume(); this.refresh(); options.onUpdate?.() },
    })
    const state = runtime.getSnapshot().state
    try {
      this.#startDateField = options.startDateInput === undefined ? null : createDateField({
        ...this.#refusal.options, ...pickerFieldBounds(this.#calendarPolicies),
        input: options.startDateInput,
        ...pickerFieldFormat(options.dateFormat, options.defaultFieldStates?.startDate, Object.hasOwn(options, 'dateFormat')),
        value: options.defaultFieldStates?.startDate === undefined ? state.value?.start.date ?? null : options.defaultFieldStates.startDate.value,
        ...(options.defaultFieldStates?.startDate === undefined ? {} : { defaultInputState: detachedFieldState(options.defaultFieldStates.startDate).inputState }),
        ...(options.policies?.date === undefined ? {} : { policies: options.policies.date }),
        ...(options.disabled === undefined ? {} : { disabled: options.disabled }),
        readOnly: options.readOnly === true || options.startDateInput.readOnly,
        required: options.required ?? options.policies?.required ?? false,
        // A range without one of its dates is no range, so emptying either date clears the value.
        onValueChange: value => this.#commitField(value === null ? 'clear' : { type: 'set-start-date', value }),
      })
      this.#endDateField = options.endDateInput === undefined ? null : createDateField({
        ...this.#refusal.options, ...pickerFieldBounds(this.#calendarPolicies),
        input: options.endDateInput,
        ...pickerFieldFormat(options.dateFormat, options.defaultFieldStates?.endDate, Object.hasOwn(options, 'dateFormat')),
        value: options.defaultFieldStates?.endDate === undefined ? state.value?.end.date ?? null : options.defaultFieldStates.endDate.value,
        ...(options.defaultFieldStates?.endDate === undefined ? {} : { defaultInputState: detachedFieldState(options.defaultFieldStates.endDate).inputState }),
        ...(options.policies?.date === undefined ? {} : { policies: options.policies.date }),
        ...(options.disabled === undefined ? {} : { disabled: options.disabled }),
        readOnly: options.readOnly === true || options.endDateInput.readOnly,
        required: options.required ?? options.policies?.required ?? false,
        onValueChange: value => this.#commitField(value === null ? 'clear' : { type: 'set-end-date', value }),
      })
      this.#startTimeField = options.startTimeInput === undefined ? null : createTimeField({
        ...this.#refusal.options, ...pickerFieldBounds(options.policies?.startTime),
        input: options.startTimeInput,
        ...pickerFieldFormat(options.timeFormat, options.defaultFieldStates?.startTime, Object.hasOwn(options, 'timeFormat')),
        value: options.defaultFieldStates?.startTime === undefined ? state.startTime : options.defaultFieldStates.startTime.value,
        ...(options.defaultFieldStates?.startTime === undefined ? {} : { defaultInputState: detachedFieldState(options.defaultFieldStates.startTime).inputState }),
        ...(options.policies?.startTime === undefined ? {} : { policies: options.policies.startTime }),
        ...(options.disabled === undefined ? {} : { disabled: options.disabled }),
        readOnly: options.readOnly === true || options.startTimeInput.readOnly,
        required: true,
        onValueChange: value => value === null || this.#commitField({ type: 'set-start-time', value }),
      })
      this.#endTimeField = options.endTimeInput === undefined ? null : createTimeField({
        ...this.#refusal.options, ...pickerFieldBounds(options.policies?.endTime),
        input: options.endTimeInput,
        ...pickerFieldFormat(options.timeFormat, options.defaultFieldStates?.endTime, Object.hasOwn(options, 'timeFormat')),
        value: options.defaultFieldStates?.endTime === undefined ? state.endTime : options.defaultFieldStates.endTime.value,
        ...(options.defaultFieldStates?.endTime === undefined ? {} : { defaultInputState: detachedFieldState(options.defaultFieldStates.endTime).inputState }),
        ...(options.policies?.endTime === undefined ? {} : { policies: options.policies.endTime }),
        ...(options.disabled === undefined ? {} : { disabled: options.disabled }),
        readOnly: options.readOnly === true || options.endTimeInput.readOnly,
        required: true,
        onValueChange: value => value === null || this.#commitField({ type: 'set-end-time', value }),
      })
      this.setPopup(pickerPopupElements(options))
      if (!this.getActive()) for (const field of [this.#startDateField, this.#endDateField, this.#startTimeField, this.#endTimeField]) field?.suspend()
    } catch (error) { this.disconnect(); throw error }
  }

  #commitField(event: DateTimeRangePickerEvent): boolean {
    return this.#syncingFields || this.handleEvent(event) || this.#refusal.because(this.#reduce(this.getSnapshot().state, event))
  }

  public getActive(): boolean { return !this.#disconnected && this.#popup.getActive() }
  public layer(): ReturnType<PickerPopup['layer']> { return this.#popup.layer() }
  public suspend(): void { this.#popup.suspend() }
  public resume(): void { this.#popup.resume() }
  public setPopup(elements: PickerPopupElements | null, options?: PickerPopupAttachOptions): void { this.#popup.attach(elements, options); this.refresh() }
  public prepareSubmission(): DraftPreparation {
    const { startDateInput, endDateInput, startTimeInput, endTimeInput } = this.options
    return prepareInputs([startDateInput, endDateInput, startTimeInput, endTimeInput])
  }

  public selectTime(value: TimeValue, endpoint?: 'start' | 'end'): boolean {
    if (!this.getActive() || this.options.disabled === true || this.options.readOnly === true || endpoint === undefined) return false
    const field = endpoint === 'start' ? this.#startTimeField : this.#endTimeField
    const draft = field?.getSnapshot().state
    if (draft?.inputState.composition != null
      || !tryCreateTimeFieldState(value, undefined, draft?.format).ok) return false
    const choice = { value, endpoint }
    this.#choice = choice
    const accepted = this.handleEvent({ type: endpoint === 'start' ? 'set-start-time' : 'set-end-time', value })
    if (!accepted) this.#choice = null
    else if (this.#choice === choice) queueMicrotask(() => { if (this.#choice === choice) this.#choice = null })
    return accepted
  }
  public getSnapshot(): RevisionSnapshot<DateTimeRangePickerState> { return this.runtime.getSnapshot() }
  public getFieldStates(): NonNullable<DateTimeRangePickerOptions['defaultFieldStates']> {
    return Object.freeze({
      ...(this.#startDateField === null ? {} : { startDate: detachedFieldState(this.#startDateField.getSnapshot().state) }),
      ...(this.#endDateField === null ? {} : { endDate: detachedFieldState(this.#endDateField.getSnapshot().state) }),
      ...(this.#startTimeField === null ? {} : { startTime: detachedFieldState(this.#startTimeField.getSnapshot().state) }),
      ...(this.#endTimeField === null ? {} : { endTime: detachedFieldState(this.#endTimeField.getSnapshot().state) }),
    })
  }

  public getMonth(): readonly (readonly DateValue[])[] {
    const state = this.getSnapshot().state.calendar
    return createCalendarMonth(state.view, this.options.policies?.date?.weekStartsOn)
  }

  public getWeek(): readonly DateValue[] {
    const state = this.getSnapshot().state.calendar
    return createCalendarWeek(state.highlighted, this.options.policies?.date?.weekStartsOn)
  }

  public getYear(): readonly (readonly CalendarMonthValue[])[] {
    return createCalendarYear(this.getSnapshot().state.calendar.view.year)
  }

  public syncControlledValues(
    values: DateTimeRangePickerControlledValues,
  ): DOMTemporalResult<RevisionSnapshot<DateTimeRangePickerState>> {
    if (
      this.controls.value !== (values.value !== undefined)
      || this.controls.highlighted !== (values.highlightedValue !== undefined)
      || this.controls.open !== (values.open !== undefined)
    ) {
      return { ok: false, error: { class: 'construction', code: 'controlled-shape-mismatch', message: 'Controlled date-time range picker values must preserve their construction-time shape.' } }
    }
    const state = this.getSnapshot().state
    const highlighted = this.controls.highlighted
      ? values.highlightedValue as DateValue
      : state.calendar.highlighted
    const next = tryCreateDateTimeRangePickerState({
      value: this.controls.value ? values.value as DateTimeRange | null : state.value,
      anchor: state.anchor,
      startTime: state.startTime,
      endTime: state.endTime,
      calendar: {
        highlighted,
        view: { year: highlighted.year, month: highlighted.month },
        viewMode: state.calendar.viewMode,
        open: this.controls.open ? values.open as boolean : state.calendar.open,
      },
    })
    const result = this.runtime.replace(this.#openState.admit(admitRangePickerTimes(this.options, next, value => value), readOpen))
    if (result.ok) {
      this.#project(this.controls.value)
      this.options.onUpdate?.()
    }
    return result
  }

  public setCellAttributes(element: HTMLElement, value: DateValue): void {
    const state = this.getSnapshot().state
    setDatePickerCellID(element, value)
    setDatePickerCellAttributes(element, {
      selected: isSelected(state, value),
      highlighted: compareDateValues(state.calendar.highlighted, value) === 0,
      available: isCalendarValueAvailable(value, this.#calendarPolicies),
      rootDisabled: this.options.disabled,
    })
  }

  public handleEvent(event: DateTimeRangePickerEvent, cause?: PopupEventCause): boolean {
    return this.#popup.handle(event, cause, {
      openAfter: () => { const result = this.#reduce(this.getSnapshot().state, event); return result.ok ? result.value.state.calendar.open : undefined },
      apply: () => this.runtime.handle(event),
      project: () => { this.refresh(); this.options.onUpdate?.() },
    })
  }

  public refresh(): void { this.#project(false) }

  /** `answered`: the owner has said which value it holds, so the inputs settle even on the value it had. */
  #project(answered: boolean): void {
    if (this.#disconnected) return
    const state = this.getSnapshot().state
    const grid = this.#popup.elements?.grid
    if (grid !== undefined) setDatePickerGridFocusEntry(grid, isCalendarValueAvailable(state.calendar.highlighted, this.#calendarPolicies), this.options.disabled)
    for (const [input, value] of [
      [this.options.startDateTimeInput, state.value?.start],
      [this.options.endDateTimeInput, state.value?.end],
    ] as const) {
      if (input !== undefined) {
        input.value = value === undefined ? '' : formatDateTimeFieldValue(value, this.options.format)
        setInteractionAttributes(input, this.options, true)
        input.readOnly = true
        input.setAttribute('aria-readonly', 'true')
      }
    }
    this.#syncingFields = true
    try {
      syncDateField(this.#startDateField, state.value?.start.date ?? null, answered)
      syncDateField(this.#endDateField, state.value?.end.date ?? null, answered)
      syncTimeField(this.#startTimeField, state.startTime, answered)
      syncTimeField(this.#endTimeField, state.endTime, answered)
      const choice = this.#choice
      if (choice !== null && compareTimeValues(choice.value, choice.endpoint === 'start' ? state.startTime : state.endTime) === 0) {
        this.#choice = null
        ;(choice.endpoint === 'start' ? this.#startTimeField : this.#endTimeField)?.replaceDraft(choice.value)
      }
    } finally { this.#syncingFields = false }
    this.#popup.refresh()
  }

  public disconnect(): void {
    if (this.#disconnected) return
    this.#disconnected = true
    let failed = false, failure: unknown
    const drain = (operation: () => void): void => { try { operation() } catch (error) { if (!failed) { failed = true; failure = error } } }
    this.#choice = null
    drain(() => this.#popup.disconnect())
    for (const field of [this.#startDateField, this.#endDateField, this.#startTimeField, this.#endTimeField]) drain(() => field?.disconnect())
    if (failed) throw failure
  }
}

function isSelected(state: DateTimeRangePickerState, value: DateValue): boolean {
  if (state.anchor !== null && compareDateValues(state.anchor, value) === 0) return true
  return state.value !== null
    && compareDateValues(state.value.start.date, value) <= 0
    && compareDateValues(value, state.value.end.date) <= 0
}

function syncTimeField(field: FacadeConnection<TimeFieldConnection> | null, value: TimeValue, answered: boolean): void {
  if (field === null) return
  const current = field.getValue()
  if (
    answered
    || current === null
    || current.hour !== value.hour
    || current.minute !== value.minute
    || current.second !== value.second
    || current.millisecond !== value.millisecond
  ) {
    field.syncControlledValues({ value })
  }
}

function syncDateField(field: FacadeConnection<DateFieldConnection> | null, value: DateValue | null, answered: boolean): void {
  if (field === null) return
  const current = field.getValue()
  if (answered || (current === null ? value !== null : value === null || compareDateValues(current, value) !== 0)) {
    field.syncControlledValues({ value })
  }
}

function rangeKey(value: DateTimeRange | null): string {
  return value === null ? '' : formatDateTimeRange(value)
}
