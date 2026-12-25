import type { RevisionSnapshot } from '@sectile/core/revision'
import { permitsInteraction } from '@sectile/core/interaction'
import type { TextEditingState, TextEvent } from '@sectile/core/text'
import { setInteractionAttributes } from '../../interaction/interaction.attributes.js'
import { ConnectionListeners } from '../../internal/connection-listeners.js'
import { TemporalFieldBinding } from './field-binding.js'
import { cancelDraftOnEscape, settleDraftOnBlur } from '../../text/draft-settlement.js'
import { bindDraftSubmission, type DraftPreparation, type DraftSettlement, type SubmittedDraft } from '../../text/draft-submission.js'
import { DraftValidity, draftDetails, type DraftMessageOptions } from '../../text/draft-validity.js'
import { FieldTextSettlement, nativeFieldSelectionEvent } from '../../text/controlled-input.js'
import { toTextEvent, type TextInput } from '../../text.js'
import { createDOMTemporalController, type DOMTemporalController, type DOMTemporalResult } from './temporal.result.js'
import { optionalInputState, rangeFormats } from './range-field-options.js'

type Endpoint = 'start' | 'end'
interface RangeValue<Value> { readonly start: Value; readonly end: Value }
interface EndpointState<Value, Format> {
  readonly value: Value | null
  readonly inputState: TextEditingState
  readonly format?: Format
}
interface RangeState<Value, Range, Format> {
  readonly value: Range | null
  readonly start: EndpointState<Value, Format>
  readonly end: EndpointState<Value, Format>
  readonly active: Endpoint
}
type FieldEvent<Value> = 'increment-segment' | 'decrement-segment' | 'commit' | 'cancel'
  | { readonly type: 'text'; readonly event: TextEvent }
  | { readonly type: 'set-value'; readonly value: Value | null }
type RangeEvent<Value> = 'cancel'
  | { readonly type: 'focus'; readonly endpoint: Endpoint }
  | { readonly type: 'field'; readonly endpoint: Endpoint; readonly event: FieldEvent<Value> }
type RangeCommand<Range> = { readonly type: 'range-committed'; readonly value: Range | null }
  | { readonly type: 'input-state-changed'; readonly endpoint: Endpoint; readonly value: TextEditingState }
  | { readonly type: 'focus-endpoint'; readonly endpoint: Endpoint }
interface StateInput<Value, Range, Format> {
  readonly value?: Range | null
  readonly startValue?: Value | null
  readonly endValue?: Value | null
  readonly startInputState?: TextEditingState
  readonly endInputState?: TextEditingState
  readonly startFormat?: Format
  readonly endFormat?: Format
  readonly active?: Endpoint
}
interface ControlledValues<Range> {
  readonly value?: Range | null
  readonly startInputState?: TextEditingState
  readonly endInputState?: TextEditingState
}
interface FieldPolicies<Value> { readonly required?: boolean; readonly min?: Value; readonly max?: Value }
interface FieldOptions<Range, State, Format, Policies> extends ControlledValues<Range>, DraftMessageOptions {
  readonly startInput: HTMLInputElement
  readonly endInput: HTMLInputElement
  readonly defaultValue?: Range | null
  readonly defaultState?: State
  readonly format?: Format
  readonly defaultStartInputState?: TextEditingState
  readonly defaultEndInputState?: TextEditingState
  readonly policies?: Policies
  readonly disabled?: boolean
  readonly readOnly?: boolean
  readonly required?: boolean
  readonly startLabel?: string
  readonly endLabel?: string
  readonly onValueChange?: (value: Range | null) => void
  readonly onStartInputStateChange?: (value: TextEditingState) => void
  readonly onEndInputStateChange?: (value: TextEditingState) => void
  readonly onUpdate?: () => void
}
export interface RangeFieldAdapter<Value, Range extends RangeValue<Value>, State extends RangeState<Value, Range, Format>, Format, Policies extends FieldPolicies<Value>> {
  readonly initial: (input: StateInput<Value, Range, Format>) => DOMTemporalResult<State>
  readonly reduce: (state: State, event: RangeEvent<Value>, options: FieldOptions<Range, State, Format, Policies>) => DOMTemporalResult<{ readonly state: State; readonly commands: readonly RangeCommand<Range>[] }>
  readonly format: (value: Value, format?: Format) => string
  readonly maximum: (format?: Format) => number
  readonly segment: (text: string, offset: number, format?: Format, key?: string) => readonly [number, number] | null
  /** The value that text pasted over a whole endpoint commits, from `pastedFieldValue`. */
  readonly pasted?: ((text: string, format?: Format) => Value | undefined) | undefined
  readonly placeholder: (format?: Format) => string
  readonly inputMode: (format?: Format) => 'numeric' | 'text'
  readonly controlledShapeMessage: string
}
interface Connection<Value, Range, State> {
  getSnapshot(): RevisionSnapshot<State>
  getValue(): Range | null
  syncControlledValues(values: ControlledValues<Range>): DOMTemporalResult<RevisionSnapshot<State>>
  handleEvent(event: RangeEvent<Value>): boolean
  prepareSubmission(): DraftPreparation
  refresh(): void
  disconnect(): void
}
interface ControlledShape { readonly value: boolean; readonly start: boolean; readonly end: boolean }

/** Shared native effects only. Each adapter supplies its canonical Temporal reducer. */
export function constructRangeField<Value, Range extends RangeValue<Value>, State extends RangeState<Value, Range, Format>, Format, Policies extends FieldPolicies<Value>>(
  adapter: RangeFieldAdapter<Value, Range, State, Format, Policies>,
  options: FieldOptions<Range, State, Format, Policies>,
): DOMTemporalResult<Connection<Value, Range, State>> {
  const controlled = { value: options.value !== undefined, start: options.startInputState !== undefined, end: options.endInputState !== undefined }
  const restored = options.defaultState
  const runtime = createDOMTemporalController<State, RangeEvent<Value>, RangeCommand<Range>, RangeCommand<Range>>({
    initial: adapter.initial({
      value: options.value !== undefined ? options.value : options.defaultValue ?? null,
      ...(restored === undefined || controlled.value ? {} : { startValue: restored.start.value, endValue: restored.end.value }),
      ...optionalInputState('startInputState', options.startInputState ?? options.defaultStartInputState ?? restored?.start.inputState),
      ...optionalInputState('endInputState', options.endInputState ?? options.defaultEndInputState ?? restored?.end.inputState),
      ...(restored === undefined ? {} : { active: restored.active }),
      ...rangeFormats(options.format, restored),
    }),
    reducer: (state, event) => adapter.reduce(state, event, options),
    reconcile: (previous, proposed) => {
      const accepted = controlled.value && (previous.value !== null || proposed.value !== null) ? previous : proposed
      return adapter.initial({
        startValue: accepted.start.value,
        endValue: accepted.end.value,
        startInputState: controlled.start ? previous.start.inputState : proposed.start.inputState,
        endInputState: controlled.end ? previous.end.inputState : proposed.end.inputState,
        active: proposed.active, ...rangeFormats(options.format, previous),
      })
    },
    notify: [
      (previous, proposed) => { if (previous.start.inputState !== proposed.start.inputState) options.onStartInputStateChange?.(proposed.start.inputState) },
      (previous, proposed) => { if (previous.end.inputState !== proposed.end.inputState) options.onEndInputStateChange?.(proposed.end.inputState) },
    ],
    toEffect: command => command, interaction: options,
    interactionIntent: event => typeof event === 'object' && event.type === 'focus' ? 'navigate' : 'mutate',
  })
  return runtime.ok ? { ok: true, value: new DOMRangeField(adapter, options, runtime.value, controlled) } : runtime
}

class DOMRangeField<Value, Range extends RangeValue<Value>, State extends RangeState<Value, Range, Format>, Format, Policies extends FieldPolicies<Value>> implements Connection<Value, Range, State> {
  readonly #adapter: RangeFieldAdapter<Value, Range, State, Format, Policies>
  readonly #options: FieldOptions<Range, State, Format, Policies>
  readonly #runtime: DOMTemporalController<State, RangeEvent<Value>, RangeCommand<Range>>
  readonly #controlled: ControlledShape
  readonly #editable: boolean
  readonly #settlements: Readonly<Record<Endpoint, FieldTextSettlement>>
  readonly #bindings: Partial<Record<Endpoint, TemporalFieldBinding>> = {}
  readonly #keydown: Record<Endpoint, (event: Event) => void>
  readonly #blur: Record<Endpoint, () => void>
  readonly #focus: Record<Endpoint, () => void>
  readonly #validity: Readonly<Record<Endpoint, DraftValidity>>
  readonly #submitted: SubmittedDraft = {
    inputs: () => [this.#options.startInput, this.#options.endInput], settle: () => this.#settle(),
    committedText: () => (['start', 'end'] as const).map(endpoint => this.#committedText(endpoint)).join('/'),
  }
  readonly #startSubmission = bindDraftSubmission(this.#submitted)
  readonly #endSubmission = bindDraftSubmission(this.#submitted)
  readonly #listeners = new ConnectionListeners()
  #active = true

  constructor(adapter: RangeFieldAdapter<Value, Range, State, Format, Policies>, options: FieldOptions<Range, State, Format, Policies>,
    runtime: DOMTemporalController<State, RangeEvent<Value>, RangeCommand<Range>>, controlled: ControlledShape) {
    this.#adapter = adapter; this.#options = options; this.#runtime = runtime; this.#controlled = controlled
    this.#settlements = { start: new FieldTextSettlement(options.startInput), end: new FieldTextSettlement(options.endInput) }
    const validity = (endpoint: Endpoint): DraftValidity => new DraftValidity(this.#input(endpoint), options, () => {
      const { format } = this.getSnapshot().state[endpoint]
      return draftDetails<Value>(options.policies, value => adapter.format(value, format), adapter.placeholder(format))
    })
    this.#validity = { start: validity('start'), end: validity('end') }
    this.#editable = permitsInteraction({ disabled: options.disabled ?? false, readOnly: options.readOnly ?? false }, 'mutate')
    this.#keydown = { start: event => this.#key('start', event), end: event => this.#key('end', event) }
    this.#blur = { start: () => this.#commitOrCancel('start'), end: () => this.#commitOrCancel('end') }
    this.#focus = { start: () => { this.handleEvent({ type: 'focus', endpoint: 'start' }) }, end: () => { this.handleEvent({ type: 'focus', endpoint: 'end' }) } }
    try {
      for (const endpoint of ['start', 'end'] as const) {
        const input = this.#input(endpoint)
        this.#bindings[endpoint] = new TemporalFieldBinding({
          element: input, getState: () => this.getSnapshot().state[endpoint].inputState,
          dispatch: native => this.#text(endpoint, native),
          keydown: this.#keydown[endpoint], blur: this.#blur[endpoint],
          ...(this.#editable ? { segments: {
            maximum: () => adapter.maximum(this.getSnapshot().state[endpoint].format),
            at: (text, offset, key) => adapter.segment(text, offset, this.getSnapshot().state[endpoint].format, key),
          }, ...(adapter.pasted === undefined ? {} : { paste: (text: string) => this.#paste(endpoint, text) }) } : {}),
        })
        this.#listeners.add(input, 'focus', this.#focus[endpoint])
      }
      this.refresh()
    } catch (error) { this.disconnect(); throw error }
  }
  getSnapshot(): RevisionSnapshot<State> { return this.#runtime.getSnapshot() }
  getValue(): Range | null { return this.getSnapshot().state.value }
  syncControlledValues(values: ControlledValues<Range>): DOMTemporalResult<RevisionSnapshot<State>> {
    if (this.#controlled.value !== (values.value !== undefined) || this.#controlled.start !== (values.startInputState !== undefined) || this.#controlled.end !== (values.endInputState !== undefined)) {
      return { ok: false, error: { class: 'construction', code: 'controlled-shape-mismatch', message: this.#adapter.controlledShapeMessage } }
    }
    const current = this.getSnapshot().state
    const value = this.#controlled.value ? values.value : current.value
    const syncValue = this.#controlled.value && (value != null || current.value !== null)
    const formats = rangeFormats(this.#options.format, current)
    // Admit endpoints before formatting; an incomplete uncontrolled range still owns its lone value.
    const admitted = this.#adapter.initial({
      startValue: syncValue ? value?.start ?? null : current.start.value,
      endValue: syncValue ? value?.end ?? null : current.end.value,
      ...optionalInputState('startInputState', this.#controlled.start ? values.startInputState : current.start.inputState),
      ...optionalInputState('endInputState', this.#controlled.end ? values.endInputState : current.end.inputState),
      active: current.active, ...formats,
    })
    if (!admitted.ok) return admitted
    const startValue = admitted.value.start.value, endValue = admitted.value.end.value
    const startInputState = this.#controlled.start ? values.startInputState : this.#settlements.start.settle(
      current.start.inputState, this.#display(current.start.value, current.start.format), this.#display(startValue, formats.startFormat))
    const endInputState = this.#controlled.end ? values.endInputState : this.#settlements.end.settle(
      current.end.inputState, this.#display(current.end.value, current.end.format), this.#display(endValue, formats.endFormat))
    const result = this.#runtime.replace(this.#adapter.initial({
      startValue, endValue, ...optionalInputState('startInputState', startInputState), ...optionalInputState('endInputState', endInputState),
      active: current.active, ...formats,
    }))
    if (result.ok) { this.#settleReports(); this.refresh(); this.#options.onUpdate?.() }
    return result
  }
  handleEvent(event: RangeEvent<Value>): boolean {
    if (!this.#active) return false
    const result = this.#runtime.handle(event)
    if (typeof event === 'object' && event.type === 'field') this.#validity[event.endpoint].report(result)
    if (result.ok) {
      this.#settleReports()
      for (const command of result.commands) {
        if (command.type === 'range-committed') {
          for (const endpoint of ['start', 'end'] as const) {
            const { inputState, format } = this.getSnapshot().state[endpoint], { text } = inputState.snapshot
            // An endpoint that still holds a draft of its own is not part of the proposal.
            this.#settlements[endpoint].propose(text === this.#display(command.value?.[endpoint] ?? null, format) ? text : null)
          }
          this.#options.onValueChange?.(command.value)
        }
        if (command.type === 'focus-endpoint') this.#input(command.endpoint).focus()
      }
      this.refresh(); this.#options.onUpdate?.()
    }
    return result.ok
  }
  /** Commits pending text; false keeps a form from sending text the range has not accepted, or one endpoint alone. */
  prepareSubmission(): DraftPreparation { return this.#startSubmission.prepare() }
  #settle(): DraftSettlement {
    const { startInput, endInput } = this.#options
    if (!this.#active || !this.#editable || !startInput.name && !endInput.name) return 'settled'
    if (this.#bindings.start?.isComposing || this.#bindings.end?.isComposing) return 'refused'
    const committed = this.#commitDrafts()
    if (committed !== 'settled') return committed
    const { start, end } = this.getSnapshot().state
    if ((start.value === null) === (end.value === null)) return 'settled'
    this.#validity[start.value === null ? 'start' : 'end'].report({ ok: false, error: { code: 'missing', message: 'Both ends of the range are required.' } })
    return 'refused'
  }
  #commitDrafts(): DraftSettlement {
    const drafts = (['start', 'end'] as const).filter(endpoint => this.#hasDraft(endpoint))
    if (drafts.length === 0) return 'settled'
    // Each end is checked against the other one, so of two new ends the later one can have to come first.
    const committed = drafts.find(endpoint => this.handleEvent({ type: 'field', endpoint, event: 'commit' }))
    if (committed === undefined) return 'refused'
    if (committed !== drafts[0]) this.#validity[drafts[0]!].settle()
    // An owner that has yet to answer leaves the text a draft, and the other end joins the range it answers with.
    if (this.#hasDraft(committed)) return this.#controlled.value ? 'unanswered' : 'refused'
    return this.#commitDrafts()
  }
  /** Withdraws the report of an endpoint without a draft, unless it stands empty beside the other one. */
  #settleReports(): void {
    const { state } = this.getSnapshot(), text = (endpoint: Endpoint): string => state[endpoint].inputState.snapshot.text
    if ((text('start').trim() === '') !== (text('end').trim() === '')) return
    // The inputs are written after this, so the state tells what they will show.
    for (const endpoint of ['start', 'end'] as const) if (text(endpoint) === this.#committedText(endpoint)) this.#validity[endpoint].settle()
  }
  refresh(): void {
    if (!this.#active) return
    const state = this.getSnapshot().state
    for (const endpoint of ['start', 'end'] as const) {
      const input = this.#input(endpoint), format = state[endpoint].format
      input.type = 'text'; input.inputMode = this.#adapter.inputMode(format)
      const placeholder = this.#adapter.placeholder(format)
      if (input.placeholder !== placeholder) input.placeholder = placeholder
      input.required = this.#options.required ?? this.#options.policies?.required ?? false
      setInteractionAttributes(input, this.#options, true, true)
      const label = endpoint === 'start' ? this.#options.startLabel : this.#options.endLabel
      if (label !== undefined) input.setAttribute('aria-label', label)
      this.#bindings[endpoint]?.render()
    }
    if (!this.#editable) return
    const start = this.#options.startInput.form, end = this.#options.endInput.form
    this.#startSubmission(start)
    this.#endSubmission(end === start ? null : end)
  }
  disconnect(): void {
    if (!this.#active) return
    this.#active = false
    this.#startSubmission(); this.#endSubmission()
    for (const endpoint of ['start', 'end'] as const) { this.#validity[endpoint].settle(); this.#bindings[endpoint]?.disconnect() }
    this.#listeners.remove()
  }
  #input(endpoint: Endpoint): HTMLInputElement { return endpoint === 'start' ? this.#options.startInput : this.#options.endInput }
  #text(endpoint: Endpoint, input: TextInput): boolean {
    const event = toTextEvent(input)
    return event !== null && this.handleEvent({ type: 'field', endpoint, event: { type: 'text', event } })
  }
  #paste(endpoint: Endpoint, text: string): boolean {
    const value = this.#adapter.pasted?.(text, this.getSnapshot().state[endpoint].format)
    return value !== undefined && this.handleEvent({ type: 'field', endpoint, event: { type: 'set-value', value } })
  }
  #key(endpoint: Endpoint, native: Event): void {
    const event = native as KeyboardEvent
    if (event.defaultPrevented || !this.#active || !this.#editable || this.#bindings[endpoint]?.isComposing || event.isComposing) return
    const semantic = event.key === 'ArrowUp' ? 'increment-segment' : event.key === 'ArrowDown' ? 'decrement-segment' : event.key === 'Enter' ? 'commit' : event.key === 'Escape' ? 'cancel' : null
    if (semantic === null) return
    if (semantic === 'cancel') {
      cancelDraftOnEscape(event, this.#hasDraft('start') || this.#hasDraft('end'), () => this.handleEvent('cancel'))
      return
    }
    event.preventDefault()
    this.handleEvent({ type: 'field', endpoint, event: { type: 'text', event: nativeFieldSelectionEvent(this.#input(endpoint)) } })
    this.handleEvent({ type: 'field', endpoint, event: semantic })
  }
  #commitOrCancel(endpoint: Endpoint): void {
    if (this.#active && this.#editable && !this.#bindings[endpoint]?.isComposing && this.#hasDraft(endpoint)) {
      settleDraftOnBlur(
        () => this.handleEvent({ type: 'field', endpoint, event: 'commit' }),
        () => this.handleEvent({ type: 'field', endpoint, event: 'cancel' }),
      )
    }
  }
  #hasDraft(endpoint: Endpoint): boolean { return this.#bindings[endpoint]?.hasDraft(this.#committedText(endpoint)) === true }
  #committedText(endpoint: Endpoint): string {
    const { value, format } = this.getSnapshot().state[endpoint]
    return this.#display(value, format)
  }
  #display(value: Value | null, format?: Format): string { return value === null ? '' : this.#adapter.format(value, format) }
}
