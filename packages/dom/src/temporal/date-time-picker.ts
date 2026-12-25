import { unwrap, type Result } from '@sectile/core/result'
import { createDOMTemporalController, createDOMTemporalFacadeConnection, type DOMTemporalController, type DOMTemporalResult } from './internal/temporal.result.js'
import type { RevisionSnapshot } from '@sectile/core/revision'
import { compareDateValues, formatDateFieldValue, type DateValue } from '@sectile/temporal/date-field'
import { compareDateTimeValues, type DateTimeValue } from '@sectile/temporal/date-time-field'
import { createCalendarMonth, createCalendarWeek, createCalendarYear, isCalendarValueAvailable, type CalendarMonthValue } from '@sectile/temporal/calendar'
import {
  applyDateTimePickerEvent,
  dateTimeCalendarPolicies,
  tryCreateDateTimePickerState,
  type DateTimePickerCommand,
  type DateTimePickerEvent,
  type DateTimePickerPolicies,
  type DateTimePickerState,
} from '@sectile/temporal/date-time-picker'
export type { DateTimePickerPolicies } from '@sectile/temporal/date-time-picker'
import { compareTimeValues, type TimeValue } from '@sectile/temporal/time-field'
import { type FacadeConnection } from '@sectile/core/adapter-runtime'
import {
  setDatePickerCellAttributes, setDatePickerCellID,
  setDatePickerGridFocusEntry,
} from './internal/date-picker-cell.js'
import { createDateField, type DateFieldConnection } from './date-field.js'
import { createDateTimeField, type DateTimeFieldConnection } from './date-time-field.js'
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
import { tryCreateDateTimeFieldState, reformatDateTimeFieldState, type DateTimeFieldState, type DateTimeFieldFormat } from '@sectile/temporal/date-time-field'

export interface DateTimePickerOptions extends PickerPopupOptions, DraftMessageOptions {
  readonly defaultState?: DateTimePickerState
  readonly defaultFieldStates?: Readonly<{ dateTime?: DateTimeFieldState; date?: DateFieldState; time?: TimeFieldState }>
  readonly dateTimeInput?: HTMLInputElement
  readonly dateInput?: HTMLInputElement
  readonly timeInput?: HTMLInputElement
  readonly format?: DateTimeFieldFormat | undefined
  readonly dateFormat?: DateFieldFormat | undefined
  readonly timeFormat?: TimeFieldFormat | undefined
  readonly policies?: DateTimePickerPolicies
  readonly value?: DateTimeValue | null
  readonly defaultValue?: DateTimeValue | null
  readonly highlightedValue?: DateValue
  readonly defaultHighlightedValue?: DateValue
  readonly referenceDate?: DateValue
  readonly open?: boolean
  readonly defaultOpen?: boolean
  readonly disabled?: boolean
  readonly readOnly?: boolean
  readonly required?: boolean
  readonly label?: string
  readonly onValueChange?: (value: DateTimeValue | null) => void
  readonly onHighlightedValueChange?: (value: DateValue) => void
  readonly onOpenChange?: PopupOpenChangeHandler
  readonly onUpdate?: () => void
}

export type DateTimePickerValueChangeHandler = NonNullable<DateTimePickerOptions['onValueChange']>
export type DateTimePickerHighlightedValueChangeHandler = NonNullable<DateTimePickerOptions['onHighlightedValueChange']>
export type DateTimePickerOpenChangeHandler = NonNullable<DateTimePickerOptions['onOpenChange']>
export type DateTimePickerUpdateHandler = NonNullable<DateTimePickerOptions['onUpdate']>

export interface DateTimePickerControlledValues {
  readonly value?: DateTimeValue | null
  readonly highlightedValue?: DateValue
  readonly open?: boolean
}

export interface DateTimePickerConnection extends PickerPopupLayer {
  prepareSubmission(): DraftPreparation
  selectTime(value: TimeValue, endpoint?: 'start' | 'end'): boolean
  getSnapshot(): RevisionSnapshot<DateTimePickerState>
  getFieldStates(): NonNullable<DateTimePickerOptions['defaultFieldStates']>
  getMonth(): readonly (readonly DateValue[])[]
  getWeek(): readonly DateValue[]
  getYear(): readonly (readonly CalendarMonthValue[])[]
  syncControlledValues(values: DateTimePickerControlledValues): DOMTemporalResult<RevisionSnapshot<DateTimePickerState>>
  setCellAttributes(element: HTMLElement, value: DateValue): void
  handleEvent(event: DateTimePickerEvent, cause?: PopupEventCause): boolean
  refresh(): void
  disconnect(): void
}

export function createDateTimePicker(
  options: DateTimePickerOptions,
): FacadeConnection<DateTimePickerConnection> {
  return unwrap(tryCreateDateTimePicker(options))
}

export function tryCreateDateTimePicker(
  options: DateTimePickerOptions,
): DOMTemporalResult<FacadeConnection<DateTimePickerConnection>> {
  return createDOMTemporalFacadeConnection(options, construct)
}

function construct(options: DateTimePickerOptions): DOMTemporalResult<DateTimePickerConnection> {
  const fields = options.defaultFieldStates
  const dateTime = preparePickerFieldState(fields?.dateTime, options.format, tryCreateDateTimeFieldState, reformatDateTimeFieldState, Object.hasOwn(options, 'format')); if (!dateTime.ok) return dateTime
  const date = preparePickerFieldState(fields?.date, options.dateFormat, tryCreateDateFieldState, reformatDateFieldState, Object.hasOwn(options, 'dateFormat')); if (!date.ok) return date
  const time = preparePickerFieldState(fields?.time, options.timeFormat, tryCreateTimeFieldState, reformatTimeFieldState, Object.hasOwn(options, 'timeFormat')); if (!time.ok) return time
  if (fields !== undefined) options = { ...options, defaultFieldStates: {
    ...(fields.dateTime === undefined ? {} : { dateTime: dateTime.value }), ...(fields.date === undefined ? {} : { date: date.value }), ...(fields.time === undefined ? {} : { time: time.value }),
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
  const initial = tryCreateDateTimePickerState({
    ...options.defaultState,
    referenceDate: options.referenceDate ?? currentReferenceDate(),
    ...(requestedValue === undefined ? {} : { value: requestedValue }),
    ...(options.defaultState === undefined && requestedValue == null && options.policies?.defaultTime !== undefined
      ? { time: options.policies.defaultTime }
      : {}),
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
  const reduce: DateTimePickerContext['reduce'] = (state, event) => {
    const result = applyDateTimePickerEvent(state, event, policies)
    return result.ok && compareTimeValues(state.time, result.value.state.time) !== 0
      ? admitSinglePickerTime(options, result, update => update.state.time) : result
  }
  const runtime = createDOMTemporalController<
    DateTimePickerState,
    DateTimePickerEvent,
    DateTimePickerCommand,
    DateTimePickerCommand
  >({
    initial: admitSinglePickerTime(options, initial, state => state.time),
    reducer: reduce,
    reconcile: (previous, proposed) => popup.admit(tryCreateDateTimePickerState({
      value: controls.value ? previous.value : proposed.value,
      // A time chosen before the day is no value for the owner to accept, so it is kept here.
      time: controls.value && (previous.value !== null || proposed.value !== null) ? previous.time : proposed.time,
      calendar: {
        ...proposed.calendar,
        highlighted: controls.highlighted
          ? previous.calendar.highlighted
          : proposed.calendar.highlighted,
        view: controls.highlighted ? previous.calendar.view : proposed.calendar.view,
        open: controls.open || popup.held ? previous.calendar.open : proposed.calendar.open,
      },
    }), readOpen),
    notify: [
      (previous, proposed) => {
        if (compareNullable(previous.value, proposed.value) !== 0) {
          options.onValueChange?.(proposed.value)
        }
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
  const picker = new DOMDateTimePicker(options, runtime.value, { controls, reduce, popup })
  return { ok: true, value: Object.assign(picker, picker.layer()) }
}

function readOpen(state: DateTimePickerState): boolean { return state.calendar.open }

interface DateTimePickerContext {
  readonly controls: { value: boolean; highlighted: boolean; open: boolean }
  readonly reduce: (state: DateTimePickerState, event: DateTimePickerEvent) => ReturnType<typeof applyDateTimePickerEvent>
  readonly popup: PickerOpenState
}

function admitSinglePickerTime<T>(options: DateTimePickerOptions, result: DOMTemporalResult<T>, project: (value: T) => TimeValue): DOMTemporalResult<T> {
  const times = (value: T) => [project(value)]
  return admitPickerTimes(admitPickerTimes(result, options.timeFormat, times),
    options.format?.time === options.timeFormat ? undefined : options.format?.time, times)
}

class DOMDateTimePicker implements Omit<DateTimePickerConnection, keyof ReturnType<PickerPopup['layer']>> {
  readonly options: DateTimePickerOptions
  readonly runtime: DOMTemporalController<DateTimePickerState, DateTimePickerEvent, DateTimePickerCommand>
  readonly controls: { value: boolean; highlighted: boolean; open: boolean }
  readonly #dateTimeField: FacadeConnection<DateTimeFieldConnection> | null = null
  readonly #dateField: FacadeConnection<DateFieldConnection> | null = null
  readonly #timeField: FacadeConnection<TimeFieldConnection> | null = null
  readonly #popup: PickerPopup
  readonly #openState: PickerOpenState
  readonly #reduce: DateTimePickerContext['reduce']
  readonly #calendarPolicies: ReturnType<typeof dateTimeCalendarPolicies>
  readonly #refusal: PickerFieldRefusal
  #choice: { readonly value: TimeValue } | null = null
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
    options: DateTimePickerOptions,
    runtime: DOMTemporalController<DateTimePickerState, DateTimePickerEvent, DateTimePickerCommand>,
    { controls, reduce, popup }: DateTimePickerContext,
  ) {
    this.options = options
    this.runtime = runtime
    this.controls = controls
    this.#openState = popup
    this.#reduce = reduce
    this.#refusal = new PickerFieldRefusal(options.message)
    this.#calendarPolicies = options.policies === undefined ? undefined : dateTimeCalendarPolicies(options.policies)
    this.#popup = new PickerPopup(options, popup, {
      createHost: createChoicePopupHost,
      readOpen: () => this.getSnapshot().state.calendar.open, revision: () => this.getSnapshot().revision, getActive: () => this.getActive(),
      close: cause => { this.handleEvent('close', cause) }, forceClose: () => { this.runtime.handle('close') },
      toggle: () => { this.handleEvent('toggle') }, keydown: this.#keydown, click: this.#click,
      suspend: () => { this.#choice = null; for (const field of [this.#dateTimeField, this.#dateField, this.#timeField]) field?.suspend(); options.onUpdate?.() },
      resume: () => { for (const field of [this.#dateTimeField, this.#dateField, this.#timeField]) field?.resume(); this.refresh(); options.onUpdate?.() },
    })
    const state = runtime.getSnapshot().state
    try {
      this.#dateTimeField = options.dateTimeInput === undefined ? null : createDateTimeField({
        ...this.#refusal.options, ...pickerFieldBounds(options.policies),
        input: options.dateTimeInput,
        ...pickerFieldFormat(options.format, options.defaultFieldStates?.dateTime, Object.hasOwn(options, 'format')),
        value: options.defaultFieldStates?.dateTime === undefined ? state.value : options.defaultFieldStates.dateTime.value,
        ...(options.defaultFieldStates?.dateTime === undefined ? {} : { defaultInputState: detachedFieldState(options.defaultFieldStates.dateTime).inputState }),
        policies: {
          ...(options.policies?.min === undefined ? {} : { min: options.policies.min }),
          ...(options.policies?.max === undefined ? {} : { max: options.policies.max }),
          ...(options.policies?.unavailable === undefined ? {} : { unavailable: options.policies.unavailable }),
          ...(options.policies?.time?.step === undefined ? {} : { step: options.policies.time.step }),
        },
        ...(options.disabled === undefined ? {} : { disabled: options.disabled }),
        readOnly: options.readOnly === true || options.dateTimeInput.readOnly,
        ...(options.required === undefined ? {} : { required: options.required }),
        ...(options.label === undefined ? {} : { label: options.label }),
        onValueChange: value => this.#commitField({ type: 'set-value', value }),
      })
      this.#dateField = options.dateInput === undefined ? null : createDateField({
        ...this.#refusal.options, ...pickerFieldBounds(this.#calendarPolicies),
        input: options.dateInput,
        ...pickerFieldFormat(options.dateFormat, options.defaultFieldStates?.date, Object.hasOwn(options, 'dateFormat')),
        value: options.defaultFieldStates?.date === undefined ? state.value?.date ?? null : options.defaultFieldStates.date.value,
        ...(options.defaultFieldStates?.date === undefined ? {} : { defaultInputState: detachedFieldState(options.defaultFieldStates.date).inputState }),
        ...(options.policies?.date === undefined ? {} : { policies: options.policies.date }),
        ...(options.disabled === undefined ? {} : { disabled: options.disabled }),
        readOnly: options.readOnly === true || options.dateInput.readOnly,
        ...(options.required === undefined ? {} : { required: options.required }),
        ...(options.label === undefined ? {} : { label: options.label }),
        onValueChange: value => this.#commitField(value === null ? { type: 'set-value', value } : { type: 'set-date', value }),
      })
      this.#timeField = options.timeInput === undefined ? null : createTimeField({
        ...this.#refusal.options, ...pickerFieldBounds(options.policies?.time),
        input: options.timeInput,
        ...pickerFieldFormat(options.timeFormat, options.defaultFieldStates?.time, Object.hasOwn(options, 'timeFormat')),
        value: options.defaultFieldStates?.time === undefined ? state.time : options.defaultFieldStates.time.value,
        ...(options.defaultFieldStates?.time === undefined ? {} : { defaultInputState: detachedFieldState(options.defaultFieldStates.time).inputState }),
        ...(options.policies?.time === undefined ? {} : { policies: options.policies.time }),
        ...(options.disabled === undefined ? {} : { disabled: options.disabled }),
        readOnly: options.readOnly === true || options.timeInput.readOnly,
        required: true,
        onValueChange: value => value === null || this.#commitField({ type: 'set-time', value }),
      })
      this.setPopup(pickerPopupElements(options))
      if (!this.getActive()) for (const field of [this.#dateTimeField, this.#dateField, this.#timeField]) field?.suspend()
    } catch (error) { this.disconnect(); throw error }
  }

  #commitField(event: DateTimePickerEvent): boolean {
    return this.#syncingFields || this.handleEvent(event) || this.#refusal.because(this.#reduce(this.getSnapshot().state, event))
  }

  public getActive(): boolean { return !this.#disconnected && this.#popup.getActive() }
  public layer(): ReturnType<PickerPopup['layer']> { return this.#popup.layer() }
  public suspend(): void { this.#popup.suspend() }
  public resume(): void { this.#popup.resume() }
  public setPopup(elements: PickerPopupElements | null, options?: PickerPopupAttachOptions): void { this.#popup.attach(elements, options); this.refresh() }
  public prepareSubmission(): DraftPreparation { return prepareInputs([this.options.dateTimeInput, this.options.dateInput, this.options.timeInput]) }

  public selectTime(value: TimeValue): boolean {
    if (!this.getActive() || this.options.disabled === true || this.options.readOnly === true) return false
    const field = this.#timeField
    const draft = field?.getSnapshot().state
    if (draft?.inputState.composition != null || this.#dateTimeField?.getSnapshot().state.inputState.composition != null
      || !tryCreateTimeFieldState(value, undefined, draft?.format).ok) return false
    const choice = { value }
    this.#choice = choice
    const accepted = this.handleEvent({ type: 'set-time', value })
    if (!accepted) this.#choice = null
    else if (this.#choice === choice) queueMicrotask(() => { if (this.#choice === choice) this.#choice = null })
    return accepted
  }
  public getSnapshot(): RevisionSnapshot<DateTimePickerState> { return this.runtime.getSnapshot() }
  public getFieldStates(): NonNullable<DateTimePickerOptions['defaultFieldStates']> {
    return Object.freeze({
      ...(this.#dateTimeField === null ? {} : { dateTime: detachedFieldState(this.#dateTimeField.getSnapshot().state) }),
      ...(this.#dateField === null ? {} : { date: detachedFieldState(this.#dateField.getSnapshot().state) }),
      ...(this.#timeField === null ? {} : { time: detachedFieldState(this.#timeField.getSnapshot().state) }),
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
    values: DateTimePickerControlledValues,
  ): DOMTemporalResult<RevisionSnapshot<DateTimePickerState>> {
    if (
      this.controls.value !== (values.value !== undefined)
      || this.controls.highlighted !== (values.highlightedValue !== undefined)
      || this.controls.open !== (values.open !== undefined)
    ) {
      return { ok: false, error: { class: 'construction', code: 'controlled-shape-mismatch', message: 'Controlled date-time picker values must preserve their construction-time shape.' } }
    }
    const state = this.getSnapshot().state
    const highlighted = this.controls.highlighted
      ? values.highlightedValue as DateValue
      : state.calendar.highlighted
    const next = tryCreateDateTimePickerState({
      value: this.controls.value ? values.value as DateTimeValue | null : state.value,
      time: state.time,
      calendar: {
        highlighted,
        view: { year: highlighted.year, month: highlighted.month },
        viewMode: state.calendar.viewMode,
        open: this.controls.open ? values.open as boolean : state.calendar.open,
      },
    })
    const result = this.runtime.replace(this.#openState.admit(admitSinglePickerTime(this.options, next, value => value.time), readOpen))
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
      selected: state.value !== null && compareDateValues(state.value.date, value) === 0,
      highlighted: compareDateValues(state.calendar.highlighted, value) === 0,
      available: isCalendarValueAvailable(value, this.#calendarPolicies),
      rootDisabled: this.options.disabled,
    })
  }

  public handleEvent(event: DateTimePickerEvent, cause?: PopupEventCause): boolean {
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
    this.#syncingFields = true
    try {
      if (this.#dateTimeField !== null && (answered || compareNullable(this.#dateTimeField.getValue(), state.value) !== 0)) {
        this.#dateTimeField.syncControlledValues({ value: state.value })
      }
      if (this.#dateField !== null && (answered || compareDateNullable(this.#dateField.getValue(), state.value?.date ?? null) !== 0)) {
        const value = state.value?.date ?? null
        this.#dateField.syncControlledValues({ value })
      }
      if (this.#timeField !== null && (answered || compareTime(this.#timeField.getValue(), state.time) !== 0)) {
        this.#timeField.syncControlledValues({ value: state.time })
      }
      const choice = this.#choice
      if (choice !== null && compareTimeValues(choice.value, state.time) === 0) {
        this.#choice = null
        this.#timeField?.replaceDraft(choice.value)
        const combined = this.#dateTimeField?.getSnapshot().state
        if (state.value !== null && combined !== undefined) {
          const prefix = formatDateFieldValue(state.value.date, combined.format?.date) + (combined.format?.separator ?? 'T')
          if (combined.inputState.snapshot.text.startsWith(prefix)) this.#dateTimeField?.replaceDraft(state.value)
        }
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
    for (const field of [this.#dateTimeField, this.#dateField, this.#timeField]) drain(() => field?.disconnect())
    if (failed) throw failure
  }
}

function compareNullable(left: DateTimeValue | null, right: DateTimeValue | null): number {
  return left === null ? right === null ? 0 : -1 : right === null ? 1 : compareDateTimeValues(left, right)
}

function compareTime(left: TimeValue | null, right: TimeValue): number {
  if (left === null) return -1
  return left.hour - right.hour
    || left.minute - right.minute
    || left.second - right.second
    || left.millisecond - right.millisecond
}

function compareDateNullable(left: DateValue | null, right: DateValue | null): number {
  return left === null ? right === null ? 0 : -1 : right === null ? 1 : compareDateValues(left, right)
}
