import { unwrap, type Result } from '@sectile/core/result'
import { createDOMTemporalController, createDOMTemporalFacadeConnection, type DOMTemporalController, type DOMTemporalResult } from './internal/temporal.result.js'
import type { RevisionSnapshot } from '@sectile/core/revision'
import { compareDateValues, type DateValue } from '@sectile/temporal/date-field'
import { createCalendarMonth, createCalendarWeek, createCalendarYear, isCalendarValueAvailable, type CalendarMonthValue } from '@sectile/temporal/calendar'
import { applyDatePickerEvent, tryCreateDatePickerState, type DatePickerCommand, type DatePickerEvent, type DatePickerPolicies, type DatePickerState, type DatePickerStateInput } from '@sectile/temporal/date-picker'
export { calendarID, createCalendarMonth, createCalendarWeek, createCalendarYear, isCalendarValueAvailable } from '@sectile/temporal/calendar'
export type { CalendarMonthValue, CalendarViewMode } from '@sectile/temporal/calendar'
export type { DatePickerPolicies } from '@sectile/temporal/date-picker'
import { type FacadeConnection } from '@sectile/core/adapter-runtime'
import {
  setDatePickerCellAttributes, setDatePickerCellID,
  setDatePickerGridFocusEntry,
} from './internal/date-picker-cell.js'
import { createDateField, type DateFieldConnection } from './date-field.js'
import { currentReferenceDate } from './internal/reference-date.js'
import { detachedFieldState } from '../text/controlled-input.js'
import { PickerFieldRefusal, pickerFieldFormat, preparePickerFieldState } from './internal/picker-field-options.js'
import type { DraftMessageOptions } from '../text/draft-validity.js'
import { prepareInputs, type DraftPreparation } from '../text/draft-submission.js'
import { formatDateFieldValue, tryCreateDateFieldState, reformatDateFieldState, type DateFieldState, type DateFieldFormat, type DateFieldGranularity } from '@sectile/temporal/date-field'
import type { PeriodPickerHost, PeriodPickerEvent } from './internal/period-picker.js'
import { PickerOpenState, PickerPopup, pickerSurfaceElements, type PickerPopupAttachOptions, type PickerPopupElements, type PickerPopupLayer, type PickerPopupOptions } from './internal/picker-popup.js'
import { getCalendarGridKey, pickerInteractionIntent, toPickerGridEvent } from './internal/calendar-grid-input.js'
import { createChoicePopupHost } from '../choice/choice-popup.js'
import type { PopupEventCause, PopupOpenChangeHandler } from '../overlay/open-change.js'
export type { LayerCloseReason, PopupEventCause, PopupInputMethod, PopupOpenChangeDetails, PopupOpenChangeRequestDetails, PopupOpenChangeRequestHandler } from '../overlay/open-change.js'

export type { AnchorHiddenPolicy, AnchoredPopupDismissalOptions, PopupPositionOptions } from '../overlay/host/anchored-popup.js'
export type { ChoicePopupOptions } from '../choice/choice-popup.js'
export type { PickerPopupAttachOptions, PickerPopupElements, PickerPopupLayer, PickerPopupOptions } from './internal/picker-popup.js'

type DatePickerStateFactory = (input: DatePickerStateInput) => ReturnType<typeof tryCreateDatePickerState>
type DatePickerReducer = (state: DatePickerState, event: DatePickerEvent, policies: DatePickerPolicies) => ReturnType<typeof applyDatePickerEvent>
interface InternalDatePickerOptions extends DatePickerOptions, Partial<PeriodPickerHost<DatePickerState>> { readonly stateFactory?: DatePickerStateFactory; readonly reducer?: DatePickerReducer; readonly inline?: boolean }

export interface DatePickerOptions extends PickerPopupOptions, DraftMessageOptions {
  readonly defaultState?: DatePickerState
  readonly defaultFieldStates?: Readonly<{ input?: DateFieldState }>
  readonly input?: HTMLInputElement
  readonly format?: DateFieldFormat | undefined
  readonly granularity?: DateFieldGranularity
  readonly policies?: DatePickerPolicies
  readonly value?: DateValue | null
  readonly defaultValue?: DateValue | null
  readonly highlightedValue?: DateValue
  readonly defaultHighlightedValue?: DateValue
  readonly referenceDate?: DateValue
  readonly open?: boolean
  readonly defaultOpen?: boolean
  readonly disabled?: boolean
  readonly readOnly?: boolean
  readonly required?: boolean
  readonly label?: string
  readonly onValueChange?: (value: DateValue | null) => void
  readonly onHighlightedValueChange?: (value: DateValue) => void
  readonly onOpenChange?: PopupOpenChangeHandler
  readonly onUpdate?: () => void
}

export type DatePickerValueChangeHandler = NonNullable<DatePickerOptions['onValueChange']>
export type DatePickerHighlightedValueChangeHandler = NonNullable<DatePickerOptions['onHighlightedValueChange']>
export type DatePickerOpenChangeHandler = NonNullable<DatePickerOptions['onOpenChange']>
export type DatePickerUpdateHandler = NonNullable<DatePickerOptions['onUpdate']>
export interface DatePickerControlledValues { readonly value?: DateValue | null; readonly highlightedValue?: DateValue; readonly open?: boolean }
export interface DatePickerConnection extends PickerPopupLayer {
  prepareSubmission(): DraftPreparation
  getSnapshot(): RevisionSnapshot<DatePickerState>
  getFieldStates(): NonNullable<DatePickerOptions['defaultFieldStates']>
  getMonth(): readonly (readonly DateValue[])[]
  getWeek(): readonly DateValue[]
  getYear(): readonly (readonly CalendarMonthValue[])[]
  syncControlledValues(values: DatePickerControlledValues): DOMTemporalResult<RevisionSnapshot<DatePickerState>>
  setCellAttributes(element: HTMLElement, value: DateValue): void
  handleEvent(event: DatePickerEvent, cause?: PopupEventCause): boolean
  refresh(): void
  disconnect(): void
}
export function createDatePicker(options: DatePickerOptions): FacadeConnection<DatePickerConnection> { return unwrap(tryCreateDatePicker(options)) }
export function tryCreateDatePicker(options: DatePickerOptions): DOMTemporalResult<FacadeConnection<DatePickerConnection>> { return createDOMTemporalFacadeConnection(options, construct) }
function construct(options: DatePickerOptions): DOMTemporalResult<DatePickerConnection> {
  if (options.defaultFieldStates?.input !== undefined) {
    const field = options.defaultFieldStates.input
    const reformatted = preparePickerFieldState(field, options.format, tryCreateDateFieldState, reformatDateFieldState, Object.hasOwn(options, 'format'))
    if (!reformatted.ok) return reformatted
    options = { ...options, defaultFieldStates: { ...options.defaultFieldStates, input: reformatted.value } }
  } else if (options.format !== undefined) {
    const valid = tryCreateDateFieldState(null, undefined, options.format)
    if (!valid.ok) return valid
  }
  const internal = options as InternalDatePickerOptions
  const stateFactory = internal.stateFactory ?? tryCreateDatePickerState
  const reducer = internal.reducer ?? applyDatePickerEvent
  const controls = { value: options.value !== undefined, highlighted: options.highlightedValue !== undefined, open: options.open !== undefined }
  const requestedValue = controls.value ? options.value : options.defaultValue
  const requestedHighlight = controls.highlighted ? options.highlightedValue : options.defaultHighlightedValue
  const requestedOpen = controls.open ? options.open : options.defaultOpen
  const initial = stateFactory({ ...options.defaultState, referenceDate: options.referenceDate ?? currentReferenceDate(), ...(requestedValue === undefined ? {} : { value: requestedValue }), ...(requestedHighlight === undefined ? {} : { highlighted: requestedHighlight }), ...(requestedOpen === undefined ? {} : { open: requestedOpen }), ...(requestedHighlight !== undefined && options.defaultState !== undefined && compareDateValues(requestedHighlight, options.defaultState.highlighted) !== 0 ? { view: { year: requestedHighlight.year, month: requestedHighlight.month } } : {}) })
  const policies = { ...options.policies, ...(options.required === undefined ? {} : { required: options.required }) }
  const popup = new PickerOpenState(options.trigger, options.onOpenChangeRequest)
  const reduce = (state: DatePickerState, event: DatePickerEvent) => reducer(state, event, policies)
  const runtime = createDOMTemporalController<DatePickerState, DatePickerEvent, DatePickerCommand, DatePickerCommand>({ initial, reducer: reduce, reconcile: (previous, proposed) => popup.admit(stateFactory({ value: controls.value ? previous.value : proposed.value, highlighted: controls.highlighted ? previous.highlighted : proposed.highlighted, open: controls.open || popup.held ? previous.open : proposed.open, view: controls.highlighted ? previous.view : proposed.view, viewMode: proposed.viewMode }), readOpen), notify: [
    (previous, proposed) => { if (compareNullable(previous.value, proposed.value) !== 0) options.onValueChange?.(proposed.value) },
    (previous, proposed) => { if (compareDateValues(previous.highlighted, proposed.highlighted) !== 0) options.onHighlightedValueChange?.(proposed.highlighted) },
    (previous, proposed) => { if (previous.open !== proposed.open && !popup.held) options.onOpenChange?.(proposed.open, popup.cause.details(proposed.open)) },
  ], toEffect: (command) => command, interaction: options, interactionIntent: pickerInteractionIntent })
  if (!runtime.ok) return runtime
  const picker = new DOMDatePicker(options, runtime.value, { controls, stateFactory, reduce, popup })
  return { ok: true, value: Object.assign(picker, picker.layer()) }
}
function readOpen(state: DatePickerState): boolean { return state.open }
interface DatePickerContext {
  readonly controls: { value: boolean; highlighted: boolean; open: boolean }
  readonly stateFactory: DatePickerStateFactory
  readonly reduce: (state: DatePickerState, event: DatePickerEvent) => ReturnType<DatePickerReducer>
  readonly popup: PickerOpenState
}
class DOMDatePicker implements Omit<DatePickerConnection, keyof ReturnType<PickerPopup['layer']>> {
  readonly options: DatePickerOptions; readonly runtime: DOMTemporalController<DatePickerState, DatePickerEvent, DatePickerCommand>; readonly controls: { value: boolean; highlighted: boolean; open: boolean }; readonly stateFactory: DatePickerStateFactory
  readonly #field: FacadeConnection<DateFieldConnection> | null = null
  readonly #popup: PickerPopup
  readonly #openState: PickerOpenState
  readonly #reduce: DatePickerContext['reduce']
  readonly #refusal: PickerFieldRefusal
  #syncingField = false
  #disconnected = false
  readonly #keyEvent: ReturnType<PeriodPickerHost<DatePickerState>['createKeyEvent']>
  readonly #keydown = (event: KeyboardEvent): void => { const grid = this.#popup.elements?.grid; if (grid === undefined || !this.getActive()) return; const semantic = this.#keyEvent(event, getCalendarGridKey(event, grid)); if (semantic !== null) { event.preventDefault(); this.handleEvent(semantic) } }
  readonly #click = (event: MouseEvent): void => { if (!this.getActive()) return; const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-date-picker-id]') : null; if (target !== null && this.#popup.elements?.grid.contains(target)) { const parsed = target.dataset['datePickerId']?.split('-').map(Number); if (parsed?.length === 3) this.handleEvent({ type: 'select', value: { year: parsed[0] as number, month: parsed[1] as number, day: parsed[2] as number } }) } }
  public constructor(options: DatePickerOptions, runtime: DOMTemporalController<DatePickerState, DatePickerEvent, DatePickerCommand>, { controls, stateFactory, reduce, popup }: DatePickerContext) {
    this.#openState = popup
    this.#reduce = reduce
    this.#refusal = new PickerFieldRefusal(options.message)
    this.options = options
    this.runtime = runtime
    const internal = options as InternalDatePickerOptions
    this.#keyEvent = internal.createKeyEvent?.(runtime.getSnapshot().state.highlighted.year) ?? toPickerGridEvent
    this.controls = controls
    this.stateFactory = stateFactory
    this.#popup = new PickerPopup(options, popup, {
      createHost: createChoicePopupHost, multiselectable: internal.multiselectable,
      readOpen: () => this.getSnapshot().state.open, revision: () => this.getSnapshot().revision, getActive: () => this.getActive(),
      close: cause => { this.handleEvent('close', cause) }, forceClose: () => { this.runtime.handle('close') },
      toggle: () => { this.handleEvent('toggle') }, keydown: this.#keydown, click: this.#click,
      suspend: () => { this.#field?.suspend(); this.options.onUpdate?.() },
      resume: () => { this.#field?.resume(); this.refresh(); this.options.onUpdate?.() },
    })
    const policies = options.policies === undefined ? undefined : internal.fieldPolicies?.(options.policies) ?? options.policies
    try {
      // A hidden input only submits the value; it has no text to edit.
      if (options.input !== undefined && options.input.type !== 'hidden') this.#field = createDateField({
        ...this.#refusal.options,
        input: options.input,
        ...(options.granularity === undefined ? {} : { granularity: options.granularity }),
        ...pickerFieldFormat(options.format, options.defaultFieldStates?.input, Object.hasOwn(options, 'format')),
        value: options.defaultFieldStates?.input === undefined ? runtime.getSnapshot().state.value : options.defaultFieldStates.input.value,
        ...(options.defaultFieldStates?.input === undefined ? {} : { defaultInputState: detachedFieldState(options.defaultFieldStates.input).inputState }),
        policies: {
          ...(policies?.min === undefined ? {} : { min: policies.min }),
          ...(policies?.max === undefined ? {} : { max: policies.max }),
          ...(policies?.unavailable === undefined ? {} : { unavailable: policies.unavailable }),
        },
        ...(options.disabled === undefined ? {} : { disabled: options.disabled }),
        readOnly: options.readOnly === true || options.input.readOnly,
        ...(options.required === undefined ? {} : { required: options.required }),
        ...(options.label === undefined ? {} : { label: options.label }),
        onValueChange: value => this.#syncingField || this.#commitText(value),
      })
      this.#popup.attach(pickerSurfaceElements(options))
      this.refresh()
      if (!this.getActive()) this.#field?.suspend()
    } catch (error) { this.disconnect(); throw error }
  }
  /** A picker of periods stores the first day of the typed one, and its input shows the stored day. */
  #commitText(typed: DateValue | null): boolean {
    const value = typed === null ? null : (this.options as InternalDatePickerOptions).normalizeValue?.(typed, this.options.policies) ?? typed
    const event = { type: 'set-value', value } as const
    if (!this.handleEvent(event)) return this.#refusal.because(this.#reduce(this.getSnapshot().state, event))
    if (compareNullable(value, typed) !== 0) this.#field?.replaceDraft(value)
    return true
  }
  public getActive(): boolean { return !this.#disconnected && this.#popup.getActive() }
  public layer(): ReturnType<PickerPopup['layer']> { return this.#popup.layer() }
  public suspend(): void { this.#popup.suspend() }
  public resume(): void { this.#popup.resume() }
  public setPopup(elements: PickerPopupElements | null, options?: PickerPopupAttachOptions): void { this.#popup.attach(elements, options); this.refresh() }
  public prepareSubmission(): DraftPreparation { return prepareInputs([this.options.input]) }
  public getSnapshot(): RevisionSnapshot<DatePickerState> { return this.runtime.getSnapshot() }
  public getFieldStates(): NonNullable<DatePickerOptions['defaultFieldStates']> { return Object.freeze(this.#field === null ? {} : { input: detachedFieldState(this.#field.getSnapshot().state) }) }
  public getMonth(): readonly (readonly DateValue[])[] { return createCalendarMonth(this.getSnapshot().state.view, this.options.policies?.weekStartsOn) }
  public getWeek(): readonly DateValue[] { return createCalendarWeek(this.getSnapshot().state.highlighted, this.options.policies?.weekStartsOn) }
  public getYear(): readonly (readonly CalendarMonthValue[])[] { return createCalendarYear(this.getSnapshot().state.view.year) }
  public syncControlledValues(values: DatePickerControlledValues): DOMTemporalResult<RevisionSnapshot<DatePickerState>> { if (this.controls.value !== (values.value !== undefined) || this.controls.highlighted !== (values.highlightedValue !== undefined) || this.controls.open !== (values.open !== undefined)) return { ok: false, error: { class: 'construction', code: 'controlled-shape-mismatch', message: 'Controlled date picker values must preserve their construction-time shape.' } }; const state = this.getSnapshot().state; const highlighted = this.controls.highlighted ? values.highlightedValue as DateValue : state.highlighted; const result = this.runtime.replace(this.#openState.admit(this.stateFactory({ value: this.controls.value ? values.value as DateValue | null : state.value, highlighted, view: { year: highlighted.year, month: highlighted.month }, viewMode: state.viewMode, open: this.controls.open ? values.open as boolean : state.open }), readOpen)); if (result.ok) { this.#project(this.controls.value); this.options.onUpdate?.() } return result }
  public setCellAttributes(element: HTMLElement, value: DateValue): void {
    const state = this.getSnapshot().state
    const project = (this.options as InternalDatePickerOptions).projectCell
    if (project !== undefined) { project(element, value, state, this.options); return }
    setDatePickerCellID(element, value)
    setDatePickerCellAttributes(element, {
      selected: state.value !== null && compareDateValues(state.value, value) === 0,
      highlighted: compareDateValues(state.highlighted, value) === 0,
      available: isCalendarValueAvailable(value, this.options.policies),
      rootDisabled: this.options.disabled,
    })
  }
  public handleEvent(event: DatePickerEvent | PeriodPickerEvent, cause?: PopupEventCause): boolean {
    return this.#popup.handle(event, cause, {
      openAfter: () => { const result = this.#reduce(this.getSnapshot().state, event as DatePickerEvent); return result.ok ? result.value.state.open : undefined },
      apply: () => this.runtime.handle(event as DatePickerEvent),
      project: () => { this.refresh(); this.options.onUpdate?.() },
    })
  }
  public refresh(): void { this.#project(false) }
  /** `answered`: the owner has said which value it holds, so the input settles even on the value it had. */
  #project(answered: boolean): void {
    if (this.#disconnected) return
    const state = this.getSnapshot().state
    const grid = this.#popup.elements?.grid
    const input = this.options.input
    if (input?.type === 'hidden') input.value = state.value === null ? '' : formatDateFieldValue(state.value, undefined, this.options.granularity)
    if (grid !== undefined) {
      const isAvailable = (this.options as InternalDatePickerOptions).isPeriodAvailable ?? isCalendarValueAvailable
      setDatePickerGridFocusEntry(grid, isAvailable(state.highlighted, this.options.policies), this.options.disabled)
    }
    if (this.#field !== null && (answered || compareNullable(this.#field.getValue(), state.value) !== 0)) {
      this.#syncingField = true
      try { this.#field.syncControlledValues({ value: state.value }) }
      finally { this.#syncingField = false }
    }
    this.#popup.refresh()
  }
  public disconnect(): void {
    if (this.#disconnected) return
    this.#disconnected = true
    let failed = false, failure: unknown
    const drain = (operation: () => void): void => { try { operation() } catch (error) { if (!failed) { failed = true; failure = error } } }
    drain(() => this.#popup.disconnect())
    drain(() => this.#field?.disconnect())
    if (failed) throw failure
  }
}
function compareNullable(left: DateValue | null, right: DateValue | null): number { return left === null ? right === null ? 0 : -1 : right === null ? 1 : compareDateValues(left, right) }
