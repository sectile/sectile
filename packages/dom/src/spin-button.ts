import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { Result } from '@sectile/core'
import { tryCreateBoundedRange, type BoundedRangeInput, type QuantizedRange } from '@sectile/core/range'
import type { RevisionSnapshot } from '@sectile/core/revision'
import {
  applySpinButtonEvent,
  getSpinButtonStepStart,
  tryCreateSpinButtonState,
  type SpinButtonCommand,
  type SpinButtonEvent,
  type SpinButtonPolicies,
  type SpinButtonState,
} from '@sectile/core/spin-button'
import { createSemanticController, type SemanticController } from '@sectile/core/adapter-runtime'
import { permitsInteraction } from '@sectile/core/interaction'
import { ConnectionListeners } from './internal/connection-listeners.js'
import { cancelDraftOnEscape, settleDraftOnBlur } from './text/draft-settlement.js'
import { bindDraftSubmission, settleDraft, type DraftPreparation, type DraftSettlement } from './text/draft-submission.js'
import { DraftValidity, type DraftMessageOptions } from './text/draft-validity.js'
export { createPressRepeat, type PressRepeatConnection, type PressRepeatOptions } from './interaction/press-repeat.js'

/** Moves by a distance, unlike `home` and `end`, which name a value. */
export type SpinButtonStep = 'increment' | 'decrement' | 'page-up' | 'page-down'

/** One request to step, made before its value is calculated. */
export interface SpinButtonStepRequestDetails {
  readonly step: SpinButtonStep
  /** The committed value. */
  readonly value: string
  /** The typed text that is not committed yet, or null. A step that is taken over uses it up. */
  readonly draft: string | null
  /** Takes the step over: no value is proposed for it. Only during the request. */
  cancel(): void
}

export interface SpinButtonOptions extends BoundedRangeInput, DraftMessageOptions {
  readonly input: HTMLInputElement
  readonly policies?: SpinButtonPolicies
  readonly value?: string
  readonly defaultValue?: string
  readonly draft?: string | null
  readonly defaultDraft?: string | null
  readonly disabled?: boolean
  readonly readOnly?: boolean
  readonly label?: string
  readonly onValueChange?: (value: string) => void
  readonly onDraftChange?: (draft: string | null) => void
  /** Asked before a step from a key or `handleEvent`, as long as one is left; `cancel` takes it over. */
  readonly onStepRequest?: (details: SpinButtonStepRequestDetails) => void
  readonly onUpdate?: () => void
}

export interface SpinButtonInputAttributesOptions {
  /** Normalized range bounds and the committed value, as decimal strings. */
  readonly min: string; readonly max: string; readonly value: string
  readonly label?: string; readonly disabled?: boolean; readonly readOnly?: boolean
}
/** Accessibility attributes the spin button connection projects on its input, for server rendering and hydration. */
export function getSpinButtonInputAttributes(options: SpinButtonInputAttributesOptions): Readonly<Record<string, string | undefined>> {
  return Object.freeze({
    role: 'spinbutton', 'aria-valuemin': options.min, 'aria-valuemax': options.max,
    'aria-valuenow': options.value, 'aria-valuetext': options.value,
    ...(options.label === undefined ? {} : { 'aria-label': options.label }),
    'aria-disabled': String(options.disabled ?? false), 'aria-readonly': String(options.readOnly ?? false),
  })
}

export type SpinButtonValueChangeHandler = NonNullable<SpinButtonOptions['onValueChange']>
export type SpinButtonDraftChangeHandler = NonNullable<SpinButtonOptions['onDraftChange']>
export type SpinButtonStepRequestHandler = NonNullable<SpinButtonOptions['onStepRequest']>
export type SpinButtonUpdateHandler = NonNullable<SpinButtonOptions['onUpdate']>

export interface SpinButtonConnection {
  readonly range: QuantizedRange
  getSnapshot(): RevisionSnapshot<SpinButtonState>
  getText(): string
  getValue(): string
  syncControlledValues(values: { readonly value?: string; readonly draft?: string | null }): Result<RevisionSnapshot<SpinButtonState>>
  handleEvent(event: SpinButtonEvent): boolean
  /** Commits typed text and waits while the owner of a controlled value answers. False: the field refused the text. */
  prepareSubmission(): DraftPreparation
  refresh(): void
  disconnect(): void
}

export function createSpinButton(options: SpinButtonOptions): FacadeConnection<SpinButtonConnection> {
  return unwrap(tryCreateSpinButton(options))
}

export function tryCreateSpinButton(options: SpinButtonOptions): Result<FacadeConnection<SpinButtonConnection>> {
  return createFacadeConnection(options, tryCreateSpinButtonConnection)
}

function tryCreateSpinButtonConnection(options: SpinButtonOptions): Result<SpinButtonConnection> {
  const range = tryCreateBoundedRange(options)
  if (!range.ok) return range
  const valueControlled = options.value !== undefined
  const draftControlled = options.draft !== undefined
  const runtime = createSemanticController<SpinButtonState, SpinButtonEvent, SpinButtonCommand, SpinButtonCommand>({
    initial: tryCreateSpinButtonState(range.value, options.value ?? options.defaultValue ?? range.value.lower, options.draft !== undefined ? options.draft : options.defaultDraft ?? null),
    reducer: (state, event) => applySpinButtonEvent(range.value, state, event, options.policies),
    reconcile: (previous, proposed) => tryCreateSpinButtonState(range.value, valueControlled ? previous.value : proposed.value, draftControlled ? previous.draft : proposed.draft),
    notify: [
      (previous, proposed) => {
        if (previous.value !== proposed.value) options.onValueChange?.(proposed.value)
      },
      (previous, proposed) => {
        if (previous.draft !== proposed.draft) options.onDraftChange?.(proposed.draft)
      },
    ],
    toEffect: (command) => command,
    interaction: options,
  })
  return runtime.ok
    ? { ok: true, value: new DOMSpinButton(options, range.value, runtime.value, valueControlled, draftControlled) }
    : runtime
}

export function toSpinButtonEvent(input: { readonly key: string; readonly altKey?: boolean; readonly ctrlKey?: boolean; readonly metaKey?: boolean }): SpinButtonEvent | null {
  if (input.altKey || input.ctrlKey || input.metaKey) return null
  if (input.key === 'ArrowUp') return 'increment'
  if (input.key === 'ArrowDown') return 'decrement'
  if (input.key === 'PageUp') return 'page-up'
  if (input.key === 'PageDown') return 'page-down'
  if (input.key === 'Home') return 'home'
  if (input.key === 'End') return 'end'
  if (input.key === 'Enter') return 'commit'
  if (input.key === 'Escape') return 'cancel'
  return null
}

function isStep(event: SpinButtonEvent): event is SpinButtonStep {
  return event === 'increment' || event === 'decrement' || event === 'page-up' || event === 'page-down'
}

class DOMSpinButton implements SpinButtonConnection {
  readonly range: QuantizedRange
  readonly #options: SpinButtonOptions
  readonly #listeners = new ConnectionListeners()
  readonly #runtime: SemanticController<SpinButtonState, SpinButtonEvent, SpinButtonCommand>
  readonly #valueControlled: boolean
  readonly #draftControlled: boolean
  readonly #validity: DraftValidity
  readonly #submission = bindDraftSubmission({ inputs: () => [this.#options.input], settle: () => this.#settle(), committedText: () => this.getValue() })
  /** The value the last event gave its owner. */
  #proposed: string | undefined
  #connected = true
  #composing = false
  #ignoreNextCompositionInput = false
  readonly #input = (event: Event): void => {
    const inputEvent = event as InputEvent
    if (this.#composing || inputEvent.isComposing) return
    const ignoreCompositionTail = this.#ignoreNextCompositionInput
      && (inputEvent.inputType === 'insertCompositionText' || inputEvent.inputType === undefined)
    this.#ignoreNextCompositionInput = false
    if (!ignoreCompositionTail) this.#handleNativeInput()
  }
  readonly #compositionStart = (): void => {
    this.#composing = true
    this.#ignoreNextCompositionInput = false
  }
  readonly #compositionEnd = (): void => {
    if (!this.#composing) return
    this.#composing = false
    this.#ignoreNextCompositionInput = true
    this.#handleNativeInput()
  }
  readonly #key = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || this.#composing || event.isComposing) return
    const semantic = toSpinButtonEvent(event)
    if (semantic === 'cancel') {
      cancelDraftOnEscape(event, this.#editable() && this.getSnapshot().state.draft !== null, () => this.handleEvent('cancel'))
    } else if (semantic !== null) { event.preventDefault(); this.handleEvent(semantic) }
  }
  readonly #blur = (): void => {
    if (this.#composing) return
    settleDraftOnBlur(() => this.handleEvent('commit'), () => this.handleEvent('cancel'))
  }

  public constructor(options: SpinButtonOptions, range: QuantizedRange, runtime: SemanticController<SpinButtonState, SpinButtonEvent, SpinButtonCommand>, valueControlled: boolean, draftControlled: boolean) {
    this.#options = options
    this.range = range
    this.#runtime = runtime
    this.#valueControlled = valueControlled
    this.#draftControlled = draftControlled
    this.#validity = new DraftValidity(options.input, options, () => ({ min: range.lower, max: range.upper, step: range.step }))
    this.#listeners.add(options.input, 'input', this.#input)
    this.#listeners.add(options.input, 'compositionstart', this.#compositionStart)
    this.#listeners.add(options.input, 'compositionend', this.#compositionEnd)
    this.#listeners.add(options.input, 'keydown', this.#key)
    this.#listeners.add(options.input, 'blur', this.#blur)
    options.input.disabled = options.disabled ?? false
    options.input.readOnly = options.readOnly ?? false
    this.refresh()
  }

  public getSnapshot(): RevisionSnapshot<SpinButtonState> { return this.#runtime.getSnapshot() }
  public getText(): string { const state = this.getSnapshot().state; return state.draft ?? state.value }
  public getValue(): string { return this.getSnapshot().state.value }
  public syncControlledValues(values: { readonly value?: string; readonly draft?: string | null }): Result<RevisionSnapshot<SpinButtonState>> {
    if (this.#valueControlled !== (values.value !== undefined) || this.#draftControlled !== (values.draft !== undefined)) return { ok: false, error: { class: 'construction', code: 'controlled-shape-mismatch', message: 'Controlled spin button values must preserve their construction-time shape.' } }
    const state = this.getSnapshot().state
    const result = this.#runtime.replace(tryCreateSpinButtonState(this.range, this.#valueControlled ? values.value as string : state.value, this.#draftControlled ? values.draft as string | null : state.draft))
    if (result.ok) {
      if (this.getSnapshot().state.draft === null) this.#validity.settle()
      this.refresh(); this.#options.onUpdate?.()
    }
    return result
  }
  public handleEvent(event: SpinButtonEvent): boolean {
    if (isStep(event) && !this.#requestStep(event)) return false
    const result = this.#runtime.handle(event)
    this.#proposed = result.ok ? result.commands.find(command => command.type === 'announce-value')?.value : undefined
    if (result.ok) this.#validity.report()
    else if (event === 'commit') this.#validity.report({ ok: false, error: { code: this.#draftCode(result.error.code), message: result.error.message } })
    this.refresh()
    if (result.ok) this.#options.onUpdate?.()
    return result.ok
  }
  /** Asks the owner before one step. False when the owner took it over, or when it ended this connection. */
  #requestStep(step: SpinButtonStep): boolean {
    const { onStepRequest, policies } = this.#options
    if (onStepRequest === undefined || !this.#editable()) return true
    const state = this.getSnapshot().state
    const bound = step === 'increment' || step === 'page-up' ? this.range.count : 0
    if (getSpinButtonStepStart(this.range, state, policies?.parse) === bound) return true
    let taken = false, asking = true
    try {
      onStepRequest(Object.freeze({ step, value: state.value, draft: state.draft, cancel(): void { if (asking) taken = true } }))
    } finally { asking = false }
    if (!this.#connected) return false
    if (taken && this.getSnapshot().state.draft !== null) this.handleEvent('cancel')
    return !taken
  }
  /** Core says only that the draft is no value of the range, so the reason is read from the text here. */
  #draftCode(code: string): string {
    const { draft } = this.getSnapshot().state
    if (code !== 'spin-button-draft-invalid' || draft === null) return code
    if (draft.trim() === '') return 'missing'
    const { parse = (text: string): string | null => text } = this.#options.policies ?? {}, text = parse(draft)
    const clamped = text === null ? null : this.range.clamp(text)
    if (text === null || clamped === null) return code
    // Both bounds are values of the range, so a refused text that clamps to one lies beyond it.
    return clamped === this.range.lower || clamped === this.range.upper ? 'value-beyond-maximum' : 'value-off-step'
  }
  public prepareSubmission(): DraftPreparation { return this.#submission.prepare() }
  #settle(): DraftSettlement {
    if (!this.#editable() || this.#options.input.name === '') return 'settled'
    if (this.#composing) return 'refused'
    // A commit ends the draft at once, so an owner that has yet to answer shows only in the value it was given.
    const settled = (): boolean => this.getText() === (this.#proposed ?? this.getValue())
    this.#proposed = undefined
    return settleDraft(settled, () => this.handleEvent('commit'), this.#valueControlled || this.#draftControlled)
  }
  #editable(): boolean {
    return permitsInteraction({ disabled: this.#options.disabled ?? false, readOnly: this.#options.readOnly ?? false }, 'mutate')
  }
  public refresh(): void {
    this.#refresh(true)
  }
  #handleNativeInput(): boolean {
    const result = this.#runtime.handle({ type: 'input', text: this.#options.input.value })
    if (!result.ok) {
      this.#refresh(true)
      return false
    }
    this.#validity.settle()
    this.#refresh(false)
    this.#options.onUpdate?.()
    return true
  }
  #refresh(writeText: boolean): void {
    const state = this.getSnapshot().state
    const options = this.#options
    const attributes = getSpinButtonInputAttributes({
      min: this.range.lower, max: this.range.upper, value: state.value,
      ...(options.label === undefined ? {} : { label: options.label }),
      ...(options.disabled === undefined ? {} : { disabled: options.disabled }),
      ...(options.readOnly === undefined ? {} : { readOnly: options.readOnly }),
    })
    for (const name in attributes) { const value = attributes[name]; if (value !== undefined) this.#options.input.setAttribute(name, value) }
    const text = this.getText()
    if (writeText && !this.#composing && this.#options.input.value !== text) this.#options.input.value = text
    if (this.#editable()) this.#submission(options.input.form)
  }
  public disconnect(): void {
    this.#connected = false
    this.#submission()
    this.#validity.settle()
    this.#listeners.remove()
  }
}
