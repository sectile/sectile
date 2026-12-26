/** The input of a field whose typed text stands for a value: what a person types, what is reported and what is submitted. */
import type { Result } from '@sectile/core'
import { attemptAll, ControllerView } from '@sectile/core/adapter-runtime'
import type { InteractionState } from '@sectile/core/interaction'
import type { RevisionResult, RevisionSnapshot } from '@sectile/core/revision'
import type { TextEditingState, TextEvent, TextSelectionInput } from '@sectile/core/text'
import { projectAccessibleLabel, projectFallback, writeAttributes } from '../interaction/interaction.attributes.js'
import { takesKey, type KeyboardInput } from '../interaction/keyboard.js'
import { ConnectionListeners, startConnection } from '../internal/connection-listeners.js'
import { cancelDraftOnEscape, settleDraftOnBlur } from './draft-settlement.js'
import { bindDraftSubmission, type DraftPreparation, type DraftSettlement, type DraftSubmission, type SubmittedDraft } from './draft-submission.js'
import { DraftValidity, type DraftMessageOptions, type FormControlIssueDetails } from './draft-validity.js'
import { DOMTextElementBinding } from './element-binding.js'
import { SubmittedText } from './submitted-text.js'

/** What every such field understands beside events of its own. */
export type FieldTextEvent = 'commit' | 'cancel' | { readonly type: 'text'; readonly event: TextEvent }

export interface FieldInputState { readonly inputState: TextEditingState }

export interface CaretPresence { readonly selection?: TextSelectionInput }

/** The control behind an input, or the part of one that the input shows. */
export interface FieldInputController {
  readonly configuration: object
  configure(configuration: object, values?: object): Result<unknown, string>
  getInteraction(): InteractionState
  getSnapshot(): RevisionSnapshot<FieldInputState>
  follow(listener: () => void): () => void
  getSubmittedText(): string
  getValueText(): string
  handleEvent(event: FieldTextEvent): RevisionResult<unknown, unknown, string>
  preview(event: 'commit'): Result<unknown, string>
  readDraft(): Result<unknown, string> | null
  syncControlledValues(values: object): Result<unknown, string>
}

type FieldValuesOf<Controller extends FieldInputController> = Omit<Parameters<Controller['syncControlledValues']>[0], keyof CaretPresence>

/** What a field is given besides its rules and its values. */
export interface FieldPageOptions extends DraftMessageOptions {
  readonly input: HTMLInputElement
  readonly onUpdate?: () => void
}

export interface FieldInputOptions<Controller> extends Omit<FieldPageOptions, 'onUpdate'> {
  readonly controller: Controller
  readonly onUpdate?: (() => void) | undefined
  /** Lets a person only read this input, while the value can still change in another way, as in the calendar of a picker. */
  readonly readOnly?: boolean
}

export interface FieldInputConnection<State, Event, Configuration, Values, Code extends string> {
  getSnapshot(): RevisionSnapshot<State>
  /** The text to edit. The input can show another one while nobody edits it. */
  getText(): string
  /** What a form reads now: the plain text of the value that the typed text stands for, or a text that stands for none as it is. */
  getSubmittedText(): string
  syncControlledValues(values: Values): Result<RevisionSnapshot<State>, Code>
  /** Puts other rules and names in the place of the old ones. A typed text stays while it can be edited. */
  configure(configuration: Configuration, values?: Values): Result<RevisionSnapshot<State>, Code>
  handleEvent(event: Event): boolean
  /** Commits typed text and waits while the owner of a controlled value answers. False: the field refused the text. */
  prepareSubmission(): DraftPreparation
  focusCurrent(options?: FocusOptions): void
  /** Shows the state again after something else wrote to the input. */
  refresh(): void
  disconnect(): void
}

/** What a key means to every such field. A key with a modifier belongs to the page. */
export function toFieldKeyEvent({ key, altKey, ctrlKey, metaKey }: KeyboardInput): 'commit' | 'cancel' | null {
  if (altKey === true || ctrlKey === true || metaKey === true) return null
  return key === 'Enter' ? 'commit' : key === 'Escape' ? 'cancel' : null
}

/** What a form reads for a field, also for a text that is still being typed. `spell` writes a value as a form reads it. */
export function readSubmittedText<State extends FieldInputState, Value>(
  controller: { getSnapshot(): RevisionSnapshot<State>; readDraft(): Result<Value | null, string> | null },
  hold: (state: State) => Value | null,
  spell: (value: Value) => string,
): string {
  const draft = controller.readDraft(), { state } = controller.getSnapshot()
  if (draft?.ok === false) return state.inputState.snapshot.text
  const value = draft === null ? hold(state) : draft.value
  return value === null ? '' : spell(value)
}

/**
 * Runs a step that may change a field, shows what became of it and tells the application. `reported` says that a refusal
 * is news as well, because it stands at the input.
 */
export function publishFieldStep<Outcome extends { readonly ok: boolean }>(
  step: () => Outcome, { view, refresh, reported = false }: { readonly view: ControllerView; readonly refresh: () => void; readonly reported?: boolean },
): Outcome {
  let outcome: Outcome | undefined
  attemptAll((attempt) => {
    attempt(() => { outcome = step() })
    const refused = outcome?.ok === false
    // The browser wrote a typed text itself. Where the owner did not take it, the input shows the held one again.
    if (!refused) attempt(refresh)
    attempt(() => { view.tell(refused && reported) })
  })
  return outcome as Outcome
}

const LABELS: WeakMap<HTMLElement, string> = /* @__PURE__ */ new WeakMap()
const PLACEHOLDERS: WeakMap<HTMLElement, string> = /* @__PURE__ */ new WeakMap()

/**
 * Every kind of field first creates what it needs itself, and then calls `connect` in its constructor. `Event` are the
 * events that its controller understands beside those of every field.
 */
export abstract class DOMFieldInput<Controller extends FieldInputController, Event> {
  public readonly input: HTMLInputElement
  protected readonly controller: Controller
  protected readonly listeners: ConnectionListeners = new ConnectionListeners()
  readonly #view: ControllerView
  readonly #validity: DraftValidity
  readonly #submitted: SubmittedText
  readonly #readOnly: boolean
  #submission: DraftSubmission | undefined
  #binding: DOMTextElementBinding | undefined
  #active = true

  /** `view` is that of a control with several inputs, which shows a change in all of them. */
  protected constructor({ controller, input, message, readOnly, onUpdate }: FieldInputOptions<Controller>, view?: ControllerView) {
    this.controller = controller
    this.input = input
    this.#readOnly = readOnly === true
    this.#view = view ?? new ControllerView(controller, () => { this.refresh() }, onUpdate)
    this.#validity = new DraftValidity(input, { message }, () => this.describe())
    this.#submitted = new SubmittedText(input, () => this.getSubmittedText())
  }

  protected connect(): void {
    startConnection(() => {
      this.#submission = bindDraftSubmission(this.submits())
      this.#binding = new DOMTextElementBinding({
        element: this.input,
        getState: () => this.controller.getSnapshot().state.inputState,
        dispatch: (event) => this.edit(event),
        shown: () => this.shown(),
        keydown: (event) => { if (!this.isComposing && takesKey(event)) this.press(event) },
        blur: (event) => {
          if (!this.isComposing) this.leave(event)
          this.rest()
        },
      })
      this.refresh()
    }, () => { this.disconnect() })
  }

  /** What a form reads for the value that the field holds. */
  public abstract hold(): string
  /** The bounds that a message can name. */
  protected abstract describe(): FormControlIssueDetails
  /** What the input says beside its text. */
  protected abstract attributes(): Readonly<Record<string, string | undefined>>

  /** Shows what the field has beside its text and its attributes. */
  protected project(): void {}
  /** The text that the input shows instead of the one to edit, or null. */
  protected shown(): string | null { return null }
  /** The focus has left the input, and the text is settled. */
  protected rest(): void {}
  protected toEvent(event: KeyboardEvent): Event | FieldTextEvent | null { return toFieldKeyEvent(event) }
  protected edit(event: TextEvent): boolean { return this.handleEvent({ type: 'text', event }) }
  /** A person asks to take the typed text. */
  protected commit(): boolean { return this.handleEvent('commit') }

  /** A key does something only where a person can edit. Elsewhere it belongs to the page, as Enter that submits a form. */
  protected press(event: KeyboardEvent): void {
    const named = this.isEditable ? this.toEvent(event) : null
    if (named === 'cancel') cancelDraftOnEscape(event, this.hasDraft(), () => this.handleEvent('cancel'))
    else if (named !== null) {
      event.preventDefault()
      if (named === 'commit') this.commit()
      else this.handleEvent(named)
    }
  }

  /** The focus leaves the input. */
  protected leave(_event: FocusEvent): void {
    if (this.hasDraft()) settleDraftOnBlur(() => this.commit(), () => this.handleEvent('cancel'))
  }

  /** What a submission settles before it reads the input. */
  protected submits(): SubmittedDraft {
    return { inputs: () => [this.input], settle: () => this.settle(), committedText: () => this.controller.getValueText() }
  }

  /** The application has said what it holds. */
  protected answered(): void { if (this.getText() === this.controller.getValueText()) this.withdrawReport() }

  /** Writes the text of the state, or the one to show, into the input. */
  protected render(): void { this.#binding?.render() }

  public get isComposing(): boolean { return this.#binding?.isComposing === true }
  protected get isActive(): boolean { return this.#active }
  protected get isEditable(): boolean {
    const { disabled, readOnly } = this.controller.getInteraction()
    return !disabled && !readOnly && !this.#readOnly
  }

  public hasDraft(): boolean { return this.#binding?.hasDraft(this.controller.getValueText()) === true }

  public getSnapshot(): ReturnType<Controller['getSnapshot']> {
    return this.controller.getSnapshot() as ReturnType<Controller['getSnapshot']>
  }

  public getText(): string { return this.controller.getSnapshot().state.inputState.snapshot.text }
  public getSubmittedText(): string { return this.controller.getSubmittedText() }

  public syncControlledValues(values: FieldValuesOf<Controller>): ReturnType<Controller['syncControlledValues']> {
    return this.#publish(() => {
      const result = this.controller.syncControlledValues({ ...values, ...this.caret() })
      if (result.ok) this.answered()
      return result
    }) as ReturnType<Controller['syncControlledValues']>
  }

  public configure(configuration: Controller['configuration'], values?: FieldValuesOf<Controller>): ReturnType<Controller['configure']> {
    return this.#publish(() => {
      const result = this.controller.configure(configuration, { ...values, ...this.caret() })
      if (result.ok && this.isReported) this.reviewReport(this.controller.preview('commit'))
      return result
    }) as ReturnType<Controller['configure']>
  }

  public handleEvent(event: Event | FieldTextEvent): boolean {
    return this.#active && this.#publish(() => {
      const result = this.controller.handleEvent(event as FieldTextEvent)
      // Only a commit reads the typed text; a refused command says nothing about it.
      if (this.#active && (result.ok || event === 'commit')) this.report(result)
      return result
    }, event === 'commit').ok
  }

  public prepareSubmission(): DraftPreparation { return this.#submission?.prepare() ?? true }
  public focusCurrent(options?: FocusOptions): void { if (this.#active) this.input.focus(options) }

  public refresh(): void {
    if (!this.#active) return
    const { input } = this, { disabled, readOnly } = this.controller.getInteraction()
    const { 'aria-label': label, placeholder, type = 'text', ...attributes } = this.attributes()
    // A hidden input only carries the value to a form.
    if (input.type !== type && input.type !== 'hidden') input.type = type
    input.disabled = disabled
    input.readOnly = readOnly || this.#readOnly
    writeAttributes(input, this.#readOnly ? { ...attributes, 'aria-readonly': 'true' } : attributes)
    projectAccessibleLabel(input, LABELS, () => label)
    projectFallback(input, 'placeholder', PLACEHOLDERS, () => placeholder)
    this.render()
    this.#submission?.(input.form)
    this.#submitted.connect()
    this.project()
  }

  public disconnect(): void {
    if (!this.#active) return
    attemptAll((attempt) => {
      // Nobody hears of the end of a composition once the input is left, and until then the field takes no commit.
      attempt(() => { this.#binding?.endComposition() })
      // The owner may have disconnected the field on hearing of it.
      if (!this.#active) return
      this.#active = false
      attempt(() => { this.#view.disconnect() })
      attempt(() => { this.#submission?.() })
      this.#submitted.disconnect()
      this.withdrawReport()
      attempt(() => { this.#binding?.disconnect() })
      this.listeners.remove()
      // Whoever connects the input next must not take the state of this control for a wish of the page.
      if (this.input.readOnly) this.input.readOnly = this.#readOnly
    })
  }

  /** Reports at the input what became of its text. */
  public report(result: Parameters<DraftValidity['report']>[0]): void { this.#validity.report(result) }
  public withdrawReport(): void { this.#validity.settle() }
  public get isReported(): boolean { return this.#validity.isRefused }

  /** A report is about the rules that refused the text. With other ones it goes, or says what they refuse now. */
  public reviewReport(result: Parameters<DraftValidity['report']>[0]): void {
    this.withdrawReport()
    if (result?.ok === false) this.report(result)
  }

  /** Commits the typed text for a submission. */
  public settle(): DraftSettlement {
    if (this.input.name === '') return 'settled'
    if (this.isComposing) return 'refused'
    if (this.controller.readDraft() === null) return 'settled'
    const typed = this.getSubmittedText()
    if (!this.handleEvent('commit')) return 'refused'
    // The owner of the text may still show it, which says nothing about a value that the field holds already.
    return this.hold() === typed ? 'settled' : 'unanswered'
  }

  /** Where the caret is now, for a change that may write another text. */
  public caret(): CaretPresence {
    const selection = this.#binding?.selection ?? null
    return selection === null ? {} : { selection }
  }

  #publish<Outcome extends { readonly ok: boolean }>(step: () => Outcome, reported = false): Outcome {
    return publishFieldStep(step, { view: this.#view, refresh: () => { this.refresh() }, reported })
  }
}
