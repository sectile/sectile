/**
 * A range of days, months or years chosen in a calendar grid. The date range picker presents it in a popup and the range
 * calendar as part of the page; only the former brings a popup host.
 */
import type { Result } from '@sectile/core/result'
import { createDOMTemporalController, createDOMTemporalFacadeConnection, type DOMTemporalController, type DOMTemporalResult } from './temporal.result.js'
import type { RevisionSnapshot } from '@sectile/core/revision'
import { applyDateFieldEvent, compareDateValues, dateRangeContains, formatDateFieldValue, formatDateValue, reformatDateFieldState, tryCreateDateFieldState, type DateFieldFormat, type DateFieldGranularity, type DateFieldState, type DateRange, type DateValue } from '@sectile/temporal/date-field'
import { createCalendarMonth, createCalendarWeek, createCalendarYear, isCalendarValueAvailable, type CalendarMonthValue } from '@sectile/temporal/calendar'
import type { DatePickerPolicies } from '@sectile/temporal/date-picker'
import { applyDateRangePickerEvent, tryCreateDateRangePickerState, type DateRangePickerCommand, type DateRangePickerEvent, type DateRangePickerState, type DateRangePickerStateInput } from '@sectile/temporal/date-range-picker'
import { type FacadeConnection } from '@sectile/core/adapter-runtime'
import {
  setDatePickerCellAttributes, setDatePickerCellID,
  setDatePickerGridFocusEntry,
} from './date-picker-cell.js'
import { getCalendarGridKey, pickerInteractionIntent, toPickerGridEvent } from './calendar-grid-input.js'
import { currentReferenceDate } from './reference-date.js'
import type { PeriodPickerHost, PeriodPickerEvent } from './period-picker.js'
import { createDateField, getDateFieldPlaceholder, type DateFieldConnection } from '../date-field.js'
import { PickerOpenState, PickerPopup, pickerSurfaceElements, type PickerHostFactory, type PickerPopupAttachOptions, type PickerPopupElements, type PickerPopupLayer, type PickerPopupOptions } from './picker-popup.js'
import type { PopupEventCause, PopupOpenChangeHandler } from '../../overlay/open-change.js'
import { PickerFieldRefusal, pickerFieldFormat, preparePickerFieldState } from './picker-field-options.js'
import { detachedFieldState } from '../../text/controlled-input.js'
import { bindDraftSubmission, type DraftSettlement, type SubmittedDraft } from '../../text/draft-submission.js'
import { DraftValidity, draftDetails, type DraftMessageOptions } from '../../text/draft-validity.js'

type Endpoint = 'start' | 'end'
type DateRangeFieldStates = Readonly<Partial<Record<Endpoint, DateFieldState>>>

type DateRangePickerStateFactory = (input: DateRangePickerStateInput) => ReturnType<typeof tryCreateDateRangePickerState>
type DateRangePickerReducer = (state: DateRangePickerState, event: DateRangePickerEvent, policies: DatePickerPolicies) => ReturnType<typeof applyDateRangePickerEvent>
interface InternalDateRangePickerOptions extends DateRangePickerOptions, Partial<PeriodPickerHost<DateRangePickerState>> { readonly stateFactory?: DateRangePickerStateFactory; readonly reducer?: DateRangePickerReducer; readonly inline?: boolean }

export interface DateRangePickerOptions extends DraftMessageOptions {
  readonly format?: DateFieldFormat | undefined
  readonly granularity?: DateFieldGranularity
  readonly defaultFieldStates?: DateRangeFieldStates
}

export interface DateRangePickerOptions extends PickerPopupOptions { readonly defaultState?: DateRangePickerState; readonly startInput?: HTMLInputElement; readonly endInput?: HTMLInputElement; readonly policies?: DatePickerPolicies; readonly value?: DateRange | null; readonly defaultValue?: DateRange | null; readonly highlightedValue?: DateValue; readonly defaultHighlightedValue?: DateValue; readonly referenceDate?: DateValue; readonly open?: boolean; readonly defaultOpen?: boolean; readonly disabled?: boolean; readonly readOnly?: boolean; readonly required?: boolean; readonly label?: string;readonly onValueChange?: (value: DateRange | null) => void; readonly onHighlightedValueChange?: (value: DateValue) => void; readonly onOpenChange?: PopupOpenChangeHandler; readonly onUpdate?: () => void }

export type DateRangePickerValueChangeHandler = NonNullable<DateRangePickerOptions['onValueChange']>
export type DateRangePickerHighlightedValueChangeHandler = NonNullable<DateRangePickerOptions['onHighlightedValueChange']>
export type DateRangePickerOpenChangeHandler = NonNullable<DateRangePickerOptions['onOpenChange']>
export type DateRangePickerUpdateHandler = NonNullable<DateRangePickerOptions['onUpdate']>
export interface DateRangePickerControlledValues { readonly value?: DateRange | null; readonly highlightedValue?: DateValue; readonly open?: boolean }
export interface DateRangePickerConnection extends PickerPopupLayer {
  prepareSubmission(): boolean
  getFieldStates(): DateRangeFieldStates
  getSnapshot(): RevisionSnapshot<DateRangePickerState>; getMonth(): readonly (readonly DateValue[])[]; getWeek(): readonly DateValue[]; getYear(): readonly (readonly CalendarMonthValue[])[]; syncControlledValues(values: DateRangePickerControlledValues): DOMTemporalResult<RevisionSnapshot<DateRangePickerState>>; setCellAttributes(element: HTMLElement, value: DateValue): void; handleEvent(event: DateRangePickerEvent, cause?: PopupEventCause): boolean; refresh(): void; disconnect(): void
}
/** Without `createHost`, `options` has to say that the calendar is inline. */
export function tryCreateRangePicker(options: DateRangePickerOptions, createHost?: PickerHostFactory): DOMTemporalResult<FacadeConnection<DateRangePickerConnection>> {
  return createDOMTemporalFacadeConnection(options, (prepared) => construct(prepared, createHost))
}
function construct(options: DateRangePickerOptions, createHost: PickerHostFactory | undefined): DOMTemporalResult<DateRangePickerConnection> {
  if (options.defaultFieldStates !== undefined) {
    const fields: Partial<Record<Endpoint, DateFieldState>> = {}
    for (const endpoint of ['start', 'end'] as const) {
      const field = options.defaultFieldStates[endpoint]
      if (field === undefined) continue
      const result = preparePickerFieldState(field, options.format, tryCreateDateFieldState, reformatDateFieldState, Object.hasOwn(options, 'format'))
      if (!result.ok) return result
      fields[endpoint] = result.value
    }
    options = { ...options, defaultFieldStates: fields }
  }
  const internal = options as InternalDateRangePickerOptions
  const stateFactory = internal.stateFactory ?? tryCreateDateRangePickerState
  const reducer = internal.reducer ?? applyDateRangePickerEvent
  const controls = { value: options.value !== undefined, highlighted: options.highlightedValue !== undefined, open: options.open !== undefined }
  const requestedValue = controls.value ? options.value : options.defaultValue
  const requestedHighlight = controls.highlighted ? options.highlightedValue : options.defaultHighlightedValue
  const requestedOpen = controls.open ? options.open : options.defaultOpen
  const initial = stateFactory({ ...options.defaultState, referenceDate: options.referenceDate ?? currentReferenceDate(), ...(requestedValue === undefined ? {} : { value: requestedValue }), calendar: { ...options.defaultState?.calendar, ...(requestedHighlight === undefined ? {} : { highlighted: requestedHighlight }), ...(requestedOpen === undefined ? {} : { open: requestedOpen }), ...(requestedHighlight !== undefined && options.defaultState !== undefined && compareDateValues(requestedHighlight, options.defaultState.calendar.highlighted) !== 0 ? { view: { year: requestedHighlight.year, month: requestedHighlight.month } } : {}) } })
  const policies = { ...options.policies, ...(options.required === undefined ? {} : { required: options.required }) }
  const popup = new PickerOpenState(options.trigger, options.onOpenChangeRequest)
  const reduce = (state: DateRangePickerState, event: DateRangePickerEvent) => reducer(state, event, policies)
  const runtime = createDOMTemporalController<DateRangePickerState, DateRangePickerEvent, DateRangePickerCommand, DateRangePickerCommand>({ initial, reducer: reduce, reconcile: (previous, proposed) => popup.admit(stateFactory({ value: controls.value ? previous.value : proposed.value, anchor: proposed.anchor, calendar: { ...proposed.calendar, highlighted: controls.highlighted ? previous.calendar.highlighted : proposed.calendar.highlighted, view: controls.highlighted ? previous.calendar.view : proposed.calendar.view, open: controls.open || popup.held ? previous.calendar.open : proposed.calendar.open } }), readOpen), notify: [
    (previous, proposed) => { if (rangeKey(previous.value) !== rangeKey(proposed.value)) options.onValueChange?.(proposed.value) },
    (previous, proposed) => { if (compareDateValues(previous.calendar.highlighted, proposed.calendar.highlighted) !== 0) options.onHighlightedValueChange?.(proposed.calendar.highlighted) },
    (previous, proposed) => { if (previous.calendar.open !== proposed.calendar.open && !popup.held) options.onOpenChange?.(proposed.calendar.open, popup.cause.details(proposed.calendar.open)) },
  ], toEffect: (command) => command, interaction: options, interactionIntent: pickerInteractionIntent })
  if (!runtime.ok) return runtime
  const picker = new DOMDateRangePicker(options, runtime.value, { controls, stateFactory, reduce, popup, createHost })
  return { ok: true, value: Object.assign(picker, picker.layer()) }
}
function readOpen(state: DateRangePickerState): boolean { return state.calendar.open }
interface DateRangePickerContext {
  readonly controls: { value: boolean; highlighted: boolean; open: boolean }
  readonly stateFactory: DateRangePickerStateFactory
  readonly reduce: (state: DateRangePickerState, event: DateRangePickerEvent) => ReturnType<DateRangePickerReducer>
  readonly popup: PickerOpenState
  readonly createHost: PickerHostFactory | undefined
}
class DOMDateRangePicker implements Omit<DateRangePickerConnection, keyof ReturnType<PickerPopup['layer']>> {
  readonly options: DateRangePickerOptions; readonly runtime: DOMTemporalController<DateRangePickerState, DateRangePickerEvent, DateRangePickerCommand>; readonly controls: { value: boolean; highlighted: boolean; open: boolean }; readonly stateFactory: DateRangePickerStateFactory
  readonly #popup: PickerPopup
  readonly #openState: PickerOpenState
  readonly #reduce: DateRangePickerContext['reduce']
  readonly #fields: Partial<Record<Endpoint, FacadeConnection<DateFieldConnection>>> = {}
  /** What a submission found wrong with the range as a whole. Each field reports its own text. */
  readonly #reports: Partial<Record<Endpoint, DraftValidity>> = {}
  readonly #refusal: PickerFieldRefusal
  readonly #fieldPolicies: DatePickerPolicies | undefined
  #draft: Record<Endpoint, DateValue | null>
  #fieldBasis: DateRange | null
  /** Whether the typed ends make a range the owner has yet to answer. A lone end is none and waits for the other. */
  #proposed = false
  readonly #submitted: SubmittedDraft = {
    inputs: () => [this.options.startInput, this.options.endInput].filter(input => input !== undefined),
    settle: () => {
      const settlement = this.#settle(), { required = this.options.policies?.required } = this.options
      return settlement === 'settled' && required === true && !this.#held() && this.getSnapshot().state.value === null ? 'refused' : settlement
    },
    committedText: () => rangeKey(this.getSnapshot().state.value),
  }
  readonly #startSubmission = bindDraftSubmission(this.#submitted)
  readonly #endSubmission = bindDraftSubmission(this.#submitted)
  #disconnected = false
  #keyEvent: ReturnType<PeriodPickerHost<DateRangePickerState>['createKeyEvent']> | undefined
  readonly #keydown = (event: KeyboardEvent): void => { const grid = this.#popup.elements?.grid; if (grid === undefined || !this.getActive()) return; const semantic = this.#keyEvent!(event, getCalendarGridKey(event, grid)); if (semantic !== null) { event.preventDefault(); this.handleEvent(semantic) } }
  readonly #click = (event: MouseEvent): void => { if (!this.getActive()) return; const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-date-picker-id]') : null; const parts = target?.dataset['datePickerId']?.split('-').map(Number); if (target !== null && this.#popup.elements?.grid.contains(target) && parts?.length === 3) this.handleEvent({ type: 'select', value: { year: parts[0] as number, month: parts[1] as number, day: parts[2] as number } }) }
  public constructor(options: DateRangePickerOptions, runtime: DOMTemporalController<DateRangePickerState, DateRangePickerEvent, DateRangePickerCommand>, { controls, stateFactory, reduce, popup, createHost }: DateRangePickerContext) {
    this.options = options; this.runtime = runtime; this.controls = controls; this.stateFactory = stateFactory; this.#openState = popup; this.#reduce = reduce
    this.#fieldBasis = runtime.getSnapshot().state.value
    this.#draft = { start: this.#fieldBasis?.start ?? null, end: this.#fieldBasis?.end ?? null }
    this.#popup = new PickerPopup(options, popup, {
      createHost, multiselectable: true,
      readOpen: () => this.getSnapshot().state.calendar.open, revision: () => this.getSnapshot().revision, getActive: () => this.getActive(),
      close: cause => { this.handleEvent('close', cause) }, forceClose: () => { this.runtime.handle('close') },
      toggle: () => { this.handleEvent('toggle') }, keydown: this.#keydown, click: this.#click,
      suspend: () => { this.#startSubmission(); this.#endSubmission(); this.#fields.start?.suspend(); this.#fields.end?.suspend(); options.onUpdate?.() },
      resume: () => { this.#fields.start?.resume(); this.#fields.end?.resume(); this.refresh(); options.onUpdate?.() },
    })
    const policies = options.policies === undefined ? undefined : (options as InternalDateRangePickerOptions).fieldPolicies?.(options.policies) ?? options.policies
    this.#fieldPolicies = policies
    this.#refusal = new PickerFieldRefusal(options.message)
    try {
      for (const [endpoint, input] of [['start', options.startInput], ['end', options.endInput]] as const) {
        if (input === undefined || input.type === 'hidden') continue
        const saved = options.defaultFieldStates?.[endpoint]
        if (saved !== undefined) this.#draft[endpoint] = saved.value
        this.#reports[endpoint] = new DraftValidity(input, options, () => {
          const { format, granularity } = this.#fields[endpoint]!.getSnapshot().state
          return draftDetails(policies, value => formatDateFieldValue(value, format, granularity), getDateFieldPlaceholder(format, granularity))
        })
        this.#fields[endpoint] = createDateField({
          ...this.#refusal.options,
          input, prepareForm: false, value: this.#draft[endpoint],
          ...(options.granularity === undefined ? {} : { granularity: options.granularity }),
          ...pickerFieldFormat(options.format, saved, Object.hasOwn(options, 'format')),
          ...(saved === undefined ? {} : { defaultInputState: detachedFieldState(saved).inputState }),
          ...(policies === undefined ? {} : { policies }),
          ...(options.disabled === undefined ? {} : { disabled: options.disabled }),
          readOnly: options.readOnly === true || input.readOnly,
          required: options.required ?? false,
          onValueChange: value => this.#commitEndpoint(endpoint, value),
          onInputStateChange: () => this.#settleReports(),
        })
      }
      this.#popup.attach(pickerSurfaceElements(options)); this.refresh()
      if (!this.getActive()) { this.#fields.start?.suspend(); this.#fields.end?.suspend() }
    } catch (error) { this.disconnect(); throw error }
  }
  public getActive(): boolean { return !this.#disconnected && this.#popup.getActive() }
  public layer(): ReturnType<PickerPopup['layer']> { return this.#popup.layer() }
  public suspend(): void { this.#popup.suspend() }
  public resume(): void { this.#popup.resume() }
  public setPopup(elements: PickerPopupElements | null, options?: PickerPopupAttachOptions): void { this.#popup.attach(elements, options); this.refresh() }
  public getFieldStates(): DateRangeFieldStates {
    return {
      ...(this.#fields.start === undefined ? {} : { start: detachedFieldState(this.#fields.start.getSnapshot().state) }),
      ...(this.#fields.end === undefined ? {} : { end: detachedFieldState(this.#fields.end.getSnapshot().state) }),
    }
  }
  public prepareSubmission(): boolean { return this.#settle() === 'settled' }
  /** Whether the picker takes no input, so that it has nothing to commit. */
  #held(): boolean { return !this.getActive() || this.options.disabled === true || this.options.readOnly === true }
  #settle(): DraftSettlement {
    if (this.#held()) return 'settled'
    this.#settleReports()
    const previous = this.#draft, candidate = { ...previous }
    const normalized: Endpoint[] = []
    for (const endpoint of ['start', 'end'] as const) {
      const field = this.#fields[endpoint]
      if (field === undefined) continue
      const { state } = field.getSnapshot()
      if (state.inputState.composition !== null) return 'refused'
      const text = state.inputState.snapshot.text
      if (text.trim() === '') { candidate[endpoint] = null; continue }
      // Read as the field would commit it; the range checks both ends together.
      const read = applyDateFieldEvent(state, 'commit', this.#fieldPolicies)
      if (!read.ok) return this.#refuse(endpoint, read)
      if (read.value.state.value === null) return 'refused'
      const stored = this.#normalize(read.value.state.value)
      if (text !== formatDateFieldValue(stored, state.format, state.granularity)) normalized.push(endpoint)
      candidate[endpoint] = stored
    }
    const missing = candidate.start === null ? 'start' : 'end'
    if ((candidate.start === null) !== (candidate.end === null)) {
      return this.#refuse(missing, { ok: false, error: { code: 'missing', message: 'Both ends of the range are required.' } })
    }
    const value = candidate.start === null || candidate.end === null ? null : { start: candidate.start, end: candidate.end }
    const outcome = this.#propose(value)
    if (outcome === 'rejected') {
      const typed = (endpoint: Endpoint): boolean => endpointKey(candidate[endpoint]) !== endpointKey(previous[endpoint])
      return this.#refuse(value === null || typed('start') && !typed('end') ? 'start' : 'end', this.#reduce(this.getSnapshot().state, { type: 'commit-range', value }))
    }
    if (outcome === 'pending') {
      this.#draft = candidate
      for (const endpoint of ['start', 'end'] as const) {
        if (normalized.includes(endpoint)) this.#fields[endpoint]?.replaceDraft(candidate[endpoint])
        else this.#fields[endpoint]?.syncControlledValues({ value: candidate[endpoint] })
      }
      return 'unanswered'
    }
    // The inputs already show the other range the owner answered with.
    if (outcome === 'replaced') return 'settled'
    for (const endpoint of normalized) this.#fields[endpoint]?.replaceDraft(candidate[endpoint])
    if (value === null) {
      this.#draft = candidate
      for (const field of [this.#fields.start, this.#fields.end]) {
        if (field === undefined) continue
        if (field.getValue() !== null) field.syncControlledValues({ value: null })
        if (field.getText() !== '') field.handleEvent('cancel')
      }
    }
    return 'settled'
  }
  #refuse(endpoint: Endpoint, reason: Parameters<DraftValidity['report']>[0]): 'refused' {
    this.#reports[endpoint]?.report(reason)
    return 'refused'
  }
  #settleReports(): void { this.#reports.start?.settle(); this.#reports.end?.settle() }
  /** A picker of periods stores the first day of a typed one. */
  #normalize(value: DateValue): DateValue {
    return (this.options as InternalDateRangePickerOptions).normalizeValue?.(value, this.options.policies) ?? value
  }
  /** Commits a typed range. An owner answers at once, with this range or another one, or leaves it pending. */
  #propose(value: DateRange | null): 'accepted' | 'pending' | 'rejected' | 'replaced' {
    const key = rangeKey(value), accepted = (): boolean => key === rangeKey(this.getSnapshot().state.value)
    if (accepted()) return 'accepted'
    this.#proposed = true
    const committed = this.handleEvent({ type: 'commit-range', value }), pending = this.#proposed
    if (!committed || accepted()) this.#proposed = false
    return !committed ? 'rejected' : accepted() ? 'accepted' : pending ? 'pending' : 'replaced'
  }
  #commitEndpoint(endpoint: Endpoint, typed: DateValue | null): boolean {
    const value = typed === null ? null : this.#normalize(typed)
    const draft = { ...this.#draft, [endpoint]: value }
    if (draft.start !== null && draft.end !== null || draft.start === null && draft.end === null) {
      const range = draft.start !== null && draft.end !== null ? { start: draft.start, end: draft.end } : null
      const outcome = this.#propose(range)
      if (outcome === 'rejected') return this.#refusal.because(this.#reduce(this.getSnapshot().state, { type: 'commit-range', value: range }))
      // The inputs already show the other range the owner answered with.
      if (outcome === 'replaced') return true
    }
    this.#draft = draft
    if (value !== null && typed !== null && compareDateValues(value, typed) !== 0) this.#fields[endpoint]?.replaceDraft(value)
    else this.#fields[endpoint]?.syncControlledValues({ value })
    return true
  }
  public getSnapshot(): RevisionSnapshot<DateRangePickerState> { return this.runtime.getSnapshot() } public getMonth(): readonly (readonly DateValue[])[] { const state = this.getSnapshot().state.calendar; return createCalendarMonth(state.view, this.options.policies?.weekStartsOn) } public getWeek(): readonly DateValue[] { const state = this.getSnapshot().state.calendar; return createCalendarWeek(state.highlighted, this.options.policies?.weekStartsOn) } public getYear(): readonly (readonly CalendarMonthValue[])[] { return createCalendarYear(this.getSnapshot().state.calendar.view.year) }
  public syncControlledValues(values: DateRangePickerControlledValues): DOMTemporalResult<RevisionSnapshot<DateRangePickerState>> { if (this.controls.value !== (values.value !== undefined) || this.controls.highlighted !== (values.highlightedValue !== undefined) || this.controls.open !== (values.open !== undefined)) return { ok: false, error: { class: 'construction', code: 'controlled-shape-mismatch', message: 'Controlled date range picker values must preserve their construction-time shape.' } }; const state = this.getSnapshot().state; const highlighted = this.controls.highlighted ? values.highlightedValue as DateValue : state.calendar.highlighted; const result = this.runtime.replace(this.#openState.admit(this.stateFactory({ value: this.controls.value ? values.value as DateRange | null : state.value, anchor: state.anchor, calendar: { highlighted, view: { year: highlighted.year, month: highlighted.month }, viewMode: state.calendar.viewMode, open: this.controls.open ? values.open as boolean : state.calendar.open } }), readOpen)); if (result.ok) { this.#project(this.#proposed); this.options.onUpdate?.() } return result }
  public setCellAttributes(element: HTMLElement, value: DateValue): void {
    const state = this.getSnapshot().state
    const project = (this.options as InternalDateRangePickerOptions).projectCell
    if (project !== undefined) { project(element, value, state, this.options); return }
    setDatePickerCellID(element, value)
    setDatePickerCellAttributes(element, {
      selected: (state.value !== null && dateRangeContains(state.value, value)) || (state.anchor !== null && compareDateValues(state.anchor, value) === 0),
      highlighted: compareDateValues(state.calendar.highlighted, value) === 0,
      available: isCalendarValueAvailable(value, this.options.policies),
      rootDisabled: this.options.disabled,
    })
  }
  public handleEvent(event: DateRangePickerEvent | PeriodPickerEvent, cause?: PopupEventCause): boolean {
    return this.#popup.handle(event, cause, {
      openAfter: () => { const result = this.#reduce(this.getSnapshot().state, event as DateRangePickerEvent); return result.ok ? result.value.state.calendar.open : undefined },
      apply: () => this.runtime.handle(event as DateRangePickerEvent),
      project: () => { this.refresh(); this.options.onUpdate?.() },
    })
  }
  public refresh(): void { this.#project(false) }
  /** `answered`: the owner has said which range it holds, so typed ends settle even on the range it had. */
  #project(answered: boolean): void {
    if (this.#disconnected) return
    const state = this.getSnapshot().state
    const internal = this.options as InternalDateRangePickerOptions
    this.#keyEvent ??= internal.createKeyEvent?.(state.calendar.highlighted.year) ?? toPickerGridEvent
    const grid = this.#popup.elements?.grid
    if (grid !== undefined) setDatePickerGridFocusEntry(grid, (internal.isPeriodAvailable ?? isCalendarValueAvailable)(state.calendar.highlighted, this.options.policies), this.options.disabled)
    if (answered || rangeKey(this.#fieldBasis) !== rangeKey(state.value)) {
      this.#fieldBasis = state.value; this.#proposed = false
      this.#settleReports()
      this.#draft = { start: state.value?.start ?? null, end: state.value?.end ?? null }
      this.#fields.start?.syncControlledValues({ value: this.#draft.start })
      this.#fields.end?.syncControlledValues({ value: this.#draft.end })
    }
    if (this.options.startInput?.type === 'hidden') this.options.startInput.value = state.value === null ? '' : formatDateValue(state.value.start)
    if (this.options.endInput?.type === 'hidden') this.options.endInput.value = state.value === null ? '' : formatDateValue(state.value.end)
    if (this.getActive()) {
      const start = this.options.startInput?.form ?? null, end = this.options.endInput?.form ?? null
      this.#startSubmission(start)
      this.#endSubmission(end === start ? null : end)
    }
    this.#popup.refresh()
  }
  public disconnect(): void {
    if (this.#disconnected) return
    this.#disconnected = true
    let failed = false, failure: unknown
    const drain = (operation: () => void): void => { try { operation() } catch (error) { if (!failed) { failed = true; failure = error } } }
    drain(() => this.#popup.disconnect()); drain(() => this.#fields.start?.disconnect()); drain(() => this.#fields.end?.disconnect())
    this.#startSubmission(); this.#endSubmission(); this.#settleReports()
    if (failed) throw failure
  }
}
function endpointKey(value: DateValue | null): string { return value === null ? '' : formatDateValue(value) }
function rangeKey(value: DateRange | null): string { return value === null ? '' : `${formatDateValue(value.start)}/${formatDateValue(value.end)}` }
