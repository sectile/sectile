import { unwrap } from '@sectile/core/result'
import { permitsInteraction } from '@sectile/core/interaction'
import { createDOMTemporalController, createDOMTemporalFacadeConnection, type DOMTemporalController, type DOMTemporalResult } from './internal/temporal.result.js'
import type { RevisionSnapshot } from '@sectile/core/revision'
import { sameTextEditingState, type TextEditingState } from '@sectile/core/text'
import { applyTimeFieldEvent, formatTimeValue, formatTimeFieldValue, parseTimeFieldValue, parseLenientTimeFieldValue, compareTimeValues, timeFieldMaximum, timeFieldNumericSegment, tryCreateTimeFieldState, type TimeFieldFormat, type TimeFieldCommand, type TimeFieldEvent, type TimeFieldPolicies, type TimeFieldState, type TimeValue } from '@sectile/temporal/time-field'
import { type FacadeConnection } from '@sectile/core/adapter-runtime'
import { setInteractionAttributes } from '../interaction/interaction.attributes.js'
import { TemporalFieldBinding, pastedFieldValue } from './internal/field-binding.js'
import { cancelDraftOnEscape, settleDraftOnBlur } from '../text/draft-settlement.js'
import { bindDraftSubmission, settleDraft, type DraftPreparation, type DraftSettlement } from '../text/draft-submission.js'
import { DraftValidity, draftDetails, type DraftMessageOptions } from '../text/draft-validity.js'
import { FieldTextSettlement, nativeFieldSelectionEvent } from '../text/controlled-input.js'
import { toTextEvent, type TextInput } from '../text.js'

export { formatTimeValue } from '@sectile/temporal/time-field'
export type { TimeValue } from '@sectile/temporal/time-field'

export interface TimeFieldOptions extends DraftMessageOptions { readonly input: HTMLInputElement; readonly policies?: TimeFieldPolicies; readonly value?: TimeValue | null; readonly defaultValue?: TimeValue | null; readonly inputState?: TextEditingState; readonly defaultInputState?: TextEditingState; readonly disabled?: boolean; readonly readOnly?: boolean; readonly required?: boolean; readonly label?: string; readonly native?: boolean; readonly format?: TimeFieldFormat; readonly prepareForm?: false; readonly onValueChange?: (value: TimeValue | null) => boolean | void; readonly onInputStateChange?: (value: TextEditingState, previousValue: TextEditingState) => void; readonly onUpdate?: () => void }

export type TimeFieldValueChangeHandler = NonNullable<TimeFieldOptions['onValueChange']>
export type TimeFieldInputStateChangeHandler = NonNullable<TimeFieldOptions['onInputStateChange']>
export type TimeFieldUpdateHandler = NonNullable<TimeFieldOptions['onUpdate']>
export interface TimeFieldControlledValues { readonly value?: TimeValue | null; readonly inputState?: TextEditingState }
export interface TimeFieldConnection { getActive(): boolean; suspend(): void; resume(): void; getSnapshot(): RevisionSnapshot<TimeFieldState>; getText(): string; getValue(): TimeValue | null; syncControlledValues(values: TimeFieldControlledValues): DOMTemporalResult<RevisionSnapshot<TimeFieldState>>; handleEvent(event: TimeFieldEvent): boolean; prepareSubmission(): DraftPreparation; replaceDraft(value: TimeValue | null): boolean; refresh(): void; disconnect(): void }

export function createTimeField(options: TimeFieldOptions): FacadeConnection<TimeFieldConnection> { return unwrap(tryCreateTimeField(options)) }
export function tryCreateTimeField(options: TimeFieldOptions): DOMTemporalResult<FacadeConnection<TimeFieldConnection>> { return createDOMTemporalFacadeConnection(options, construct) }
function construct(options: TimeFieldOptions): DOMTemporalResult<TimeFieldConnection> {
  const valueControlled = options.value !== undefined; const inputControlled = options.inputState !== undefined
  const policies = Object.freeze({ ...options.policies, ...(options.required === undefined ? {} : { required: options.required }) })
  const format = options.native === true ? undefined : options.format
  const runtime = createDOMTemporalController<TimeFieldState, TimeFieldEvent, TimeFieldCommand, TimeFieldCommand>({ initial: tryCreateTimeFieldState(valueControlled ? options.value as TimeValue | null : options.defaultValue ?? null, inputControlled ? options.inputState : options.defaultInputState, format), reducer: (state, event) => applyTimeFieldEvent(state, event, policies), reconcile: (previous, proposed) => tryCreateTimeFieldState(valueControlled ? previous.value : proposed.value, inputControlled ? previous.inputState : proposed.inputState, format), notify: (previous, proposed) => { if (!sameTextEditingState(previous.inputState, proposed.inputState)) options.onInputStateChange?.(proposed.inputState, previous.inputState) }, toEffect: (command) => command, interaction: options })
  return runtime.ok ? { ok: true, value: new DOMTimeField(options, runtime.value, valueControlled, inputControlled) } : runtime
}
class DOMTimeField implements TimeFieldConnection {
  readonly #options: TimeFieldOptions; readonly #runtime: DOMTemporalController<TimeFieldState, TimeFieldEvent, TimeFieldCommand>; readonly #valueControlled: boolean; readonly #inputControlled: boolean
  readonly #settlement: FieldTextSettlement
  readonly #binding: TemporalFieldBinding
  readonly #editable: boolean
  readonly #validity: DraftValidity
  readonly #submission = bindDraftSubmission({ inputs: () => [this.#options.input], settle: () => this.#settle(), committedText: () => this.#committedText() })
  readonly #keydown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || !this.getActive() || !this.#editable || this.#binding.isComposing || event.isComposing) return
    const key = event.key
    if (this.#options.native === true && (key.startsWith('Arrow') || key === 'Home' || key === 'End')) return
    const increment = key === 'ArrowUp'
    const decrement = key === 'ArrowDown'
    const semantic = increment ? 'increment-segment' : decrement ? 'decrement-segment' : key === 'Enter' ? 'commit' : key === 'Escape' ? 'cancel' : null
    if (semantic === null) return
    if (semantic === 'cancel') {
      cancelDraftOnEscape(event, this.#binding.hasDraft(this.#committedText()), () => this.handleEvent('cancel'))
      return
    }
    event.preventDefault()
    if (this.#options.native !== true) this.#syncSelection()
    this.handleEvent(semantic)
  }
  readonly #blur = (): void => {
    if (this.getActive() && this.#editable && !this.#binding.isComposing && this.#binding.hasDraft(this.#committedText())) {
      settleDraftOnBlur(() => this.handleEvent('commit'), () => this.handleEvent('cancel'))
    }
  }
  #committedText(): string {
    const { value, format } = this.getSnapshot().state
    return value === null ? '' : formatTimeFieldValue(value, format)
  }
  public constructor(options: TimeFieldOptions, runtime: DOMTemporalController<TimeFieldState, TimeFieldEvent, TimeFieldCommand>, valueControlled: boolean, inputControlled: boolean) { this.#options = options; this.#runtime = runtime; this.#valueControlled = valueControlled; this.#inputControlled = inputControlled
    this.#settlement = new FieldTextSettlement(options.input)
    this.#validity = new DraftValidity(options.input, options, () => {
      const { format } = this.getSnapshot().state
      return draftDetails(options.policies, value => formatTimeFieldValue(value, format), options.native === true ? '' : getTimeFieldPlaceholder(format))
    })
    this.#editable = permitsInteraction({ disabled: options.disabled ?? false, readOnly: options.readOnly ?? false }, 'mutate')
    this.#binding = new TemporalFieldBinding({
      element: options.input, getState: () => this.getSnapshot().state.inputState,
      dispatch: (input) => this.#text(input), keydown: this.#keydown, blur: this.#blur,
      ...(this.#editable && options.native !== true ? { segments: {
        maximum: () => timeFieldMaximum(options.format),
        at: (text, offset, key) => timeFieldNumericSegment(text, offset, options.format, key),
      }, paste: text => this.#paste(text) } : {}),
    })
    this.refresh()
  }
  public getActive(): boolean { return this.#binding.isActive }
  public suspend(): void { this.#submission(); this.#binding.suspend() }
  public resume(): void { this.#binding.resume(); try { if (this.getActive()) this.refresh() } catch (error) { this.suspend(); throw error } }
  public getSnapshot(): RevisionSnapshot<TimeFieldState> { return this.#runtime.getSnapshot() }
  public getText(): string { return this.getSnapshot().state.inputState.snapshot.text }
  public getValue(): TimeValue | null { return this.getSnapshot().state.value }
  public syncControlledValues(values: TimeFieldControlledValues): DOMTemporalResult<RevisionSnapshot<TimeFieldState>> {
    if (this.#valueControlled !== (values.value !== undefined) || this.#inputControlled !== (values.inputState !== undefined)) return { ok: false, error: { class: 'construction', code: 'controlled-shape-mismatch', message: 'Controlled time field values must preserve their construction-time shape.' } }
    const state = this.getSnapshot().state, value = this.#valueControlled ? values.value as TimeValue | null : state.value
    const admitted = tryCreateTimeFieldState(value, this.#inputControlled ? values.inputState : state.inputState, state.format)
    if (!admitted.ok) return admitted
    const next = admitted.value.value
    const inputState = this.#inputControlled ? values.inputState as TextEditingState : this.#settlement.settle(state.inputState, this.#committedText(), next === null ? '' : formatTimeFieldValue(next, state.format))
    const result = this.#runtime.replace(tryCreateTimeFieldState(next, inputState, state.format))
    if (result.ok) {
      if (this.getText() === this.#committedText()) this.#validity.settle()
      this.refresh(); this.#options.onUpdate?.()
    }
    return result
  }
  public handleEvent(event: TimeFieldEvent): boolean {
    const previous = this.getSnapshot()
    const result = this.#runtime.handle(event); this.#validity.report(result)
    if (result.ok) {
      for (const command of result.commands) {
        if (command.type !== 'value-committed') continue
        this.#settlement.propose(this.getText())
        if (this.#options.onValueChange?.(command.value) === false) {
          this.#settlement.propose(null)
          this.#runtime.replace({ ok: true, value: previous.state })
          this.refresh()
          this.#validity.report({ ok: false, error: { code: 'unavailable', message: 'The parent control rejected the time value.' } })
          this.#options.onUpdate?.()
          return false
        }
      }
      this.refresh(); this.#options.onUpdate?.()
    }
    return result.ok
  }
  public prepareSubmission(): DraftPreparation { return this.#submission.prepare() }
  #settle(): DraftSettlement {
    if (!this.getActive() || !this.#editable || this.#options.input.name === '') return 'settled'
    if (this.#binding.isComposing) return 'refused'
    return settleDraft(() => this.#showsValue(), () => this.handleEvent('commit'), this.#valueControlled)
  }
  /** Whether the text stands for the value, also when it spells the same time another way. */
  #showsValue(): boolean {
    const { value, format } = this.getSnapshot().state, text = this.getText()
    if (text.trim() === '') return value === null
    const parsed = parseTimeFieldValue(format === undefined ? text.trim() : text, format)
    return parsed.ok && value !== null && compareTimeValues(value, parsed.value) === 0
  }

  public replaceDraft(value: TimeValue | null): boolean {
    if (this.#binding.isComposing) return false
    const update = this.#runtime.replace(tryCreateTimeFieldState(value, undefined, this.getSnapshot().state.format))
    if (update.ok) { this.#validity.report(); this.refresh(); this.#options.onUpdate?.() }
    return update.ok
  }

  public refresh(): void { const input = this.#options.input; const native = this.#options.native === true, format = this.getSnapshot().state.format; input.type = native ? 'time' : 'text'; input.inputMode = native ? '' : format?.dayPeriods !== undefined ? 'text' : 'numeric'; const placeholder = native ? '' : getTimeFieldPlaceholder(format); if (input.placeholder !== placeholder) input.placeholder = placeholder; input.required = this.#options.required ?? this.#options.policies?.required ?? false; setInteractionAttributes(input, this.#options, true, true); if (this.#options.label !== undefined) input.setAttribute('aria-label', this.#options.label); this.#binding.render()
    if (this.#editable && this.#options.prepareForm !== false && this.getActive()) this.#submission(input.form)
  }
  public disconnect(): void { this.#submission(); this.#validity.settle(); this.#binding.disconnect() }
  #text(input: TextInput): boolean { const event = toTextEvent(input); return event !== null && this.handleEvent({ type: 'text', event }) }
  #paste(text: string): boolean {
    const value = pastedFieldValue(text, this.getSnapshot().state.format, parseTimeFieldValue, parseLenientTimeFieldValue)
    return value !== undefined && this.handleEvent({ type: 'set-value', value })
  }
  #syncSelection(): void {
    this.handleEvent({ type: 'text', event: nativeFieldSelectionEvent(this.#options.input) })
  }
}
export function getTimeFieldPlaceholder(format?: TimeFieldFormat): string {
  if (format === undefined) return 'HH:mm'
  const labels = { hour: format.hourCycle === 'h11' || format.hourCycle === 'h12' ? 'hh' : 'HH', minute: 'mm', second: 'ss', millisecond: 'SSS', dayPeriod: format.dayPeriods?.join('/') ?? '' }
  return format.order.reduce((text, part, index) => text + labels[part] + format.literals[index + 1], format.literals[0]!)
}
