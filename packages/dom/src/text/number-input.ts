import type { Result } from '@sectile/core'
import { attemptAll, ControllerView } from '@sectile/core/adapter-runtime'
import type { InteractionState } from '@sectile/core/interaction'
import type { NumberFieldEvent, NumberFieldFormat } from '@sectile/core/number-field'
import type { RevisionResult, RevisionSnapshot } from '@sectile/core/revision'
import type { TextEditingState, TextSelectionInput } from '@sectile/core/text'
import { projectAccessibleLabel, writeAttributes } from '../interaction/interaction.attributes.js'
import { takesKey, type KeyboardInput } from '../interaction/keyboard.js'
import { ConnectionListeners } from '../internal/connection-listeners.js'
import type { PageConfigured } from '../internal/page-configuration.js'
import { toTextEvent } from '../text.js'
import { cancelDraftOnEscape, settleDraftOnBlur } from './draft-settlement.js'
import { bindDraftSubmission, type DraftPreparation, type DraftSettlement } from './draft-submission.js'
import { DraftValidity, type DraftMessageOptions, type FormControlIssueDetails } from './draft-validity.js'
import { DOMTextElementBinding } from './element-binding.js'
import { FormattedText } from './formatted-text.js'
import { SubmittedText } from './submitted-text.js'

interface NumberInputConfiguration { readonly label?: string }

interface NumberInputState { readonly inputState: TextEditingState }

/** The control behind an input that holds one number, alone or as the amount of a unit. */
interface NumberInputController<Configuration, State, Event, Values>
  extends PageConfigured<Configuration, Values & CaretPresence, RevisionSnapshot<State>> {
  getInputText(): string
  getInteraction(): InteractionState
  getSnapshot(): RevisionSnapshot<State>
  follow(listener: () => void): () => void
  getSubmittedText(): string
  getValueText(): string
  handleEvent(event: Event | NumberFieldEvent): RevisionResult<State, unknown>
  readDraft(): Result<unknown> | null
  syncControlledValues(values: Values & CaretPresence): Result<RevisionSnapshot<State>>
}

interface CaretPresence { readonly selection?: TextSelectionInput }

export interface NumberInputOptions<Controller> extends DraftMessageOptions {
  readonly controller: Controller
  readonly input: HTMLInputElement
  readonly onUpdate?: () => void
}

export interface NumberInputConnection<State, Event, Configuration, Values> {
  getSnapshot(): RevisionSnapshot<State>
  /** The text to edit. The input can show another one while nobody edits it. */
  getText(): string
  /** What a form reads now: the value that the text stands for as a plain decimal, or a text that stands for none as it is. */
  getSubmittedText(): string
  syncControlledValues(values: Values): Result<RevisionSnapshot<State>>
  /** Puts other rules and names in the place of the old ones. A typed text stays while it can be edited. */
  configure(configuration: Configuration, values?: Values): Result<RevisionSnapshot<State>>
  handleEvent(event: Event): boolean
  /** Commits typed text and waits while the owner of a controlled value answers. False: the field refused the text. */
  prepareSubmission(): DraftPreparation
  focusCurrent(options?: FocusOptions): void
  /** Shows the state again after something else wrote to the input. */
  refresh(): void
  disconnect(): void
}

/** What a key means to a field of one number. A key with a modifier belongs to the page. */
export function toNumberInputEvent({ key, altKey, ctrlKey, metaKey }: KeyboardInput): 'commit' | 'cancel' | null {
  if (altKey === true || ctrlKey === true || metaKey === true) return null
  return key === 'Enter' ? 'commit' : key === 'Escape' ? 'cancel' : null
}

/** What a form reads for a field, also for a text that is still being typed. `spell` makes a plain decimal of a value. */
export function readSubmittedText<State extends NumberInputState, Value>(
  controller: { getSnapshot(): RevisionSnapshot<State>; readDraft(): Result<Value | null> | null },
  hold: (state: State) => Value | null,
  spell: (value: Value) => string,
): string {
  const draft = controller.readDraft(), { state } = controller.getSnapshot()
  if (draft?.ok === false) return state.inputState.snapshot.text
  const value = draft === null ? hold(state) : draft.value
  return value === null ? '' : spell(value)
}

/** What the input of a field shows while nobody edits it: the settled value in the format, or a text that is still a draft. */
export function readInputText(
  controller: { getSnapshot(): RevisionSnapshot<NumberInputState>; getValueText(): string }, format: NumberFieldFormat | undefined,
): string {
  const { text } = controller.getSnapshot().state.inputState.snapshot
  const value = format === undefined || text !== controller.getValueText() ? null : format.read(text)
  return value === null ? text : (format as NumberFieldFormat).format(value)
}

/** What the input of a field says beside its text. States that do not apply are left out. */
export function getNumberInputAttributes(
  controller: { getInteraction(): InteractionState; readonly configuration: NumberInputConfiguration },
  inputMode: 'decimal' | 'text',
): Readonly<Record<string, string | undefined>> {
  const { disabled, readOnly } = controller.getInteraction(), { label } = controller.configuration
  return Object.freeze({
    inputmode: inputMode,
    'aria-disabled': disabled ? 'true' : undefined,
    'aria-readonly': readOnly ? 'true' : undefined,
    ...(label === undefined ? {} : { 'aria-label': label }),
  })
}

const LABELS: WeakMap<HTMLElement, string> = /* @__PURE__ */ new WeakMap()

/** The input of a field that holds one number: what a person types, what shows, what is reported and what is submitted. */
export abstract class DOMNumberInput<
  Configuration extends NumberInputConfiguration, State extends NumberInputState, Event, Values extends object,
  Controller extends NumberInputController<Configuration, State, Event, Values>,
> implements NumberInputConnection<State, Event | NumberFieldEvent, Configuration, Values> {
  protected readonly controller: Controller
  protected readonly input: HTMLInputElement
  protected readonly listeners: ConnectionListeners = new ConnectionListeners()
  readonly #view: ControllerView
  readonly #binding: DOMTextElementBinding
  readonly #formatted: FormattedText
  readonly #validity: DraftValidity
  readonly #submitted: SubmittedText
  readonly #submission = bindDraftSubmission({
    inputs: () => [this.input], settle: () => this.#settle(), committedText: () => this.controller.getValueText(),
  })
  #active = true

  protected constructor({ controller, input, message, onUpdate }: NumberInputOptions<Controller>) {
    this.controller = controller
    this.input = input
    this.#view = new ControllerView(controller, () => { this.refresh() }, onUpdate)
    this.#validity = new DraftValidity(input, { message }, () => this.describe())
    this.#submitted = new SubmittedText(input, () => this.getSubmittedText())
    this.#formatted = new FormattedText({
      element: input,
      editable: () => {
        const { disabled, readOnly } = controller.getInteraction()
        return !disabled && !readOnly
      },
      getText: () => this.getText(),
      getRestingText: () => controller.getInputText(),
      render: () => { this.#binding.render() },
    }, this.listeners)
    this.#binding = new DOMTextElementBinding({
      element: input,
      getState: () => this.getSnapshot().state.inputState,
      dispatch: (typed) => {
        const event = toTextEvent(typed)
        return event !== null && this.handleEvent({ type: 'text', event })
      },
      shown: () => this.#formatted.shown,
    })
    this.listeners.add(input, 'keydown', (event) => {
      if (this.#binding.isComposing || !takesKey(event)) return
      const named = toNumberInputEvent(event)
      if (named === 'commit') {
        event.preventDefault()
        this.handleEvent('commit')
      } else if (named === 'cancel') cancelDraftOnEscape(event, this.#hasDraft(), () => this.handleEvent('cancel'))
    })
    this.listeners.add(input, 'blur', () => {
      if (!this.#binding.isComposing && this.#hasDraft()) settleDraftOnBlur(() => this.handleEvent('commit'), () => this.handleEvent('cancel'))
      this.#formatted.leave()
    })
  }

  /** What a form reads for the value that the field holds. */
  protected abstract hold(): string
  /** The bounds that a message can name. */
  protected abstract describe(): FormControlIssueDetails
  protected abstract attributes(): Readonly<Record<string, string | undefined>>
  /** Shows what the field has beside its text. */
  protected abstract project(): void

  public getSnapshot(): RevisionSnapshot<State> { return this.controller.getSnapshot() }
  public getText(): string { return this.getSnapshot().state.inputState.snapshot.text }
  public getSubmittedText(): string { return this.controller.getSubmittedText() }

  public syncControlledValues(values: Values): Result<RevisionSnapshot<State>> {
    return this.#publish(() => {
      const result = this.controller.syncControlledValues({ ...values, ...this.#caret() })
      if (result.ok && this.getText() === this.controller.getValueText()) this.#validity.settle()
      return result
    })
  }

  public configure(configuration: Configuration, values?: Values): Result<RevisionSnapshot<State>> {
    return this.#publish(() => {
      const result = this.controller.configure(configuration, { ...values, ...this.#caret() } as Values & CaretPresence)
      // A report is about the rules that refused the text.
      if (result.ok) this.#validity.settle()
      return result
    })
  }

  public handleEvent(event: Event | NumberFieldEvent): boolean {
    return this.#active && this.#publish(() => {
      const result = this.controller.handleEvent(event)
      // Only a commit reads the typed text; a refused command says nothing about it.
      if (this.#active && (result.ok || event === 'commit')) this.#validity.report(result)
      return result
    }, event === 'commit').ok
  }

  public prepareSubmission(): DraftPreparation { return this.#submission.prepare() }
  public focusCurrent(options?: FocusOptions): void { if (this.#active) this.input.focus(options) }

  public refresh(): void {
    if (!this.#active) return
    const { input } = this, { disabled, readOnly } = this.controller.getInteraction()
    const { 'aria-label': label, ...attributes } = this.attributes()
    input.type = 'text'
    input.disabled = disabled
    input.readOnly = readOnly
    writeAttributes(input, attributes)
    projectAccessibleLabel(input, LABELS, () => label)
    this.#binding.render()
    this.#submission(input.form)
    this.#submitted.connect()
    this.project()
  }

  public disconnect(): void {
    if (!this.#active) return
    this.#active = false
    this.#view.disconnect()
    this.#submission()
    this.#submitted.disconnect()
    this.#formatted.disconnect()
    this.#validity.settle()
    this.#binding.disconnect()
    this.listeners.remove()
  }

  /** Runs a step that may change the state. A refused commit is news as well, because it is reported at the input. */
  #publish<Outcome extends { readonly ok: boolean }>(step: () => Outcome, reported = false): Outcome {
    let outcome: Outcome | undefined
    attemptAll((attempt) => {
      attempt(() => { outcome = step() })
      const refused = outcome?.ok === false
      // The browser wrote a typed text itself. Where the owner did not take it, the input shows the held one again.
      if (!refused) attempt(() => { this.refresh() })
      attempt(() => { this.#view.tell(refused && reported) })
    })
    return outcome as Outcome
  }

  #caret(): CaretPresence {
    const { selection } = this.#binding
    return selection === null ? {} : { selection }
  }

  #hasDraft(): boolean { return this.#binding.hasDraft(this.controller.getValueText()) }

  #settle(): DraftSettlement {
    if (this.input.name === '') return 'settled'
    if (this.#binding.isComposing) return 'refused'
    if (this.controller.readDraft() === null) return 'settled'
    const typed = this.getSubmittedText()
    if (!this.handleEvent('commit')) return 'refused'
    // The owner of the text may still show it, which says nothing about a value that the field holds already.
    return this.hold() === typed ? 'settled' : 'unanswered'
  }
}
