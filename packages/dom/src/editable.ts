import type { Result } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import {
  createEditableController as createCoreEditableController,
  type EditableCommand,
  type EditableConfiguration as CoreEditableConfiguration,
  type EditableControlledValues,
  type EditableController as CoreEditableController,
  type EditableControllerOptions as CoreEditableControllerOptions,
  type EditableEvent,
  type EditableState,
} from '@sectile/core/editable'
import { unwrap } from '@sectile/core/result'
import type { RevisionSnapshot } from '@sectile/core/revision'
import { projectAccessibleLabel, setInteractionAttributes } from './interaction/interaction.attributes.js'
import { takesKey, unsupportedKey, usesKey, type KeyboardInput } from './interaction/keyboard.js'
import { ConnectionListeners } from './internal/connection-listeners.js'
import { focusIsNowhere, holdsFocus, leavesRoot, watchFocusLoss, watchFocusTurn } from './internal/focus-loss.js'
import { withPageConfiguration, type PageConfiguration, type PageConfigured } from './internal/page-configuration.js'
import { bindDraftSubmission, type DraftPreparation, type DraftSettlement } from './text/draft-submission.js'
import { DraftValidity, type DraftMessageOptions } from './text/draft-validity.js'

export type { EditableControlledValues, EditableEvent, EditablePolicies, EditableState } from '@sectile/core/editable'

/** What an application can change while the editable is in use. What it leaves out takes its default. */
export interface EditableConfiguration extends CoreEditableConfiguration {
  /** Commits the text when the focus leaves the editable. Its own triggers belong to it. */
  readonly submitOnBlur?: boolean
  readonly label?: string
  /** The name that a form submits the value with. A text that is being edited is committed first. */
  readonly name?: string
}

export interface EditableControllerOptions
  extends EditableConfiguration, Omit<CoreEditableControllerOptions, keyof CoreEditableConfiguration> {}

export interface EditableKeyboardInput extends KeyboardInput {
  /** Where the key was pressed. Enter opens an edit from the preview and ends one in a text of one line. */
  readonly target?: 'preview' | 'input' | 'lines' | 'trigger'
}

export interface EditableController
  extends Omit<CoreEditableController<EditableKeyboardInput, EditableCommand>, 'configure'>,
  PageConfigured<EditableConfiguration, EditableControlledValues, RevisionSnapshot<EditableState>> {}

/** The elements of an editable. The triggers may be left out. */
export interface EditableParts {
  readonly preview: HTMLElement
  readonly input: HTMLInputElement | HTMLTextAreaElement
  readonly editTrigger?: HTMLElement
  readonly submitTrigger?: HTMLElement
  readonly cancelTrigger?: HTMLElement
}

export interface EditableConnectionOptions extends EditableParts, DraftMessageOptions {
  readonly controller: EditableController
  readonly root: HTMLElement
  readonly onUpdate?: () => void
}

export type EditableOptions = EditableControllerOptions & Omit<EditableConnectionOptions, 'controller'>

export interface EditableInputAttributesOptions { readonly label?: string }
/** Accessibility attributes the editable connection projects on its input, for server rendering and hydration. */
export function getEditableInputAttributes(options: EditableInputAttributesOptions): Readonly<Record<string, string | undefined>> {
  return options.label === undefined ? noEditableInputAttributes : Object.freeze({ 'aria-label': options.label })
}
const noEditableInputAttributes: Readonly<Record<string, string | undefined>> = Object.freeze({})

export type EditableValueChangeHandler = NonNullable<EditableOptions['onValueChange']>
export type EditableEditingChangeHandler = NonNullable<EditableOptions['onEditingChange']>
export type EditableUpdateHandler = NonNullable<EditableOptions['onUpdate']>

export interface EditableConnection {
  getSnapshot(): RevisionSnapshot<EditableState>
  syncControlledValues(values: EditableControlledValues): Result<RevisionSnapshot<EditableState>>
  /** Puts other rules and names in the place of the old ones. An open edit stays, unless it is no longer allowed. */
  configure(configuration: EditableConfiguration, values?: EditableControlledValues): Result<RevisionSnapshot<EditableState>>
  /** Shows the editable with other elements. Those that are left out are no part of it any more. */
  setParts(parts: EditableParts): void
  handleEvent(event: EditableEvent): boolean
  /** Whether the policies take the text as it is now. */
  canCommit(): boolean
  /**
   * Commits an open edit before a form reads the value. The answer is `false` for a refused text, which is reported at
   * the input, and `'unavailable'` when the owner of the value did not take it.
   */
  prepareSubmission(): DraftPreparation
  /** Moves the focus to the text of an open edit, or to the preview. */
  focusCurrent(options?: FocusOptions): void
  /** Shows the state again after something else wrote to the elements. */
  refresh(): void
  disconnect(): void
}

export function createEditableController(options: EditableControllerOptions): Result<EditableController> {
  const page: PageConfiguration<EditableConfiguration> = { current: options }
  const created = createCoreEditableController<EditableKeyboardInput, EditableCommand>(options, {
    toEvent: toEditableEvent,
    toEffect: (command) => command,
    unsupported: unsupportedKey,
  })
  return created.ok ? { ok: true, value: withPageConfiguration(created.value, page) } : created
}

/** Connects an editable to its elements. */
export function connectEditable(options: EditableConnectionOptions): EditableConnection {
  return new DOMEditable(options)
}

export function createEditable(options: EditableOptions): FacadeConnection<EditableConnection> { return unwrap(tryCreateEditable(options)) }

export function tryCreateEditable(options: EditableOptions): Result<FacadeConnection<EditableConnection>> {
  const { onUpdate, root, message, preview, input, editTrigger, submitTrigger, cancelTrigger, ...rules } = options
  // Neither the publication nor the controller holds the first elements after others have taken their place.
  return createFacadeConnection<Pick<EditableOptions, 'onUpdate'>, EditableConnection>(onUpdate === undefined ? {} : { onUpdate }, (publication) => {
    const controller = createEditableController(rules)
    return controller.ok
      ? { ok: true, value: connectEditable({
        ...publication, controller: controller.value, root, message, preview, input,
        ...(editTrigger === undefined ? {} : { editTrigger }), ...(submitTrigger === undefined ? {} : { submitTrigger }),
        ...(cancelTrigger === undefined ? {} : { cancelTrigger }),
      }) }
      : controller
  })
}

function toEditableEvent({ key, altKey, ctrlKey, metaKey, target }: EditableKeyboardInput): EditableEvent | null {
  if (altKey === true || ctrlKey === true || metaKey === true) return null
  if (key === 'Escape') return 'cancel'
  if (key !== 'Enter') return null
  return target === 'preview' ? 'start-edit' : target === 'input' ? 'commit' : null
}

const LABELS: WeakMap<HTMLElement, string> = /* @__PURE__ */ new WeakMap()
/** The refusals that are about the text. */
const JUDGED = /^editable-(?:empty|invalid)-value$/u

class DOMEditable implements EditableConnection {
  readonly #controller: EditableController
  readonly #root: HTMLElement
  readonly #onUpdate: (() => void) | undefined
  readonly #messages: DraftMessageOptions
  readonly #listeners = new ConnectionListeners()
  readonly #submission = bindDraftSubmission({
    // A text area takes part in a form in the same way.
    inputs: () => [this.#parts.input as HTMLInputElement],
    settle: () => this.#settle(),
    committedText: () => this.getSnapshot().state.value,
  })
  readonly #stopWatching: () => void
  #parts: EditableParts
  #validity: DraftValidity
  #active = true
  #composing = false

  public constructor({ controller, root, onUpdate, message, ...parts }: EditableConnectionOptions) {
    this.#controller = controller
    this.#root = root
    this.#onUpdate = onUpdate
    this.#messages = { message }
    this.#parts = parts
    this.#validity = this.#connect()
    this.#listeners.add(root, 'keydown', this.#keydown)
    const leave = (): void => { if (controller.configuration.submitOnBlur === true) this.handleEvent('leave') }
    this.#listeners.add(root, 'focusout', (event) => { if (event.relatedTarget !== null && leavesRoot(root, event)) leave() })
    // A person who presses an empty place leaves as well. An element that is only replaced leaves nobody.
    this.#stopWatching = watchFocusLoss(root, { place: () => undefined, lost: (_, removed) => { if (!removed) leave() } })
    this.refresh()
  }

  public getSnapshot(): RevisionSnapshot<EditableState> { return this.#controller.getSnapshot() }
  public canCommit(): boolean { return this.#controller.canCommit() }

  public syncControlledValues(values: EditableControlledValues): Result<RevisionSnapshot<EditableState>> {
    return this.#publish(() => this.#controller.syncControlledValues(values))
  }

  public configure(configuration: EditableConfiguration, values?: EditableControlledValues): Result<RevisionSnapshot<EditableState>> {
    const { editing } = this.getSnapshot().state, inside = holdsFocus(this.#root)
    const result = this.#publish(() => this.#controller.configure(configuration, values))
    // An edit that is no longer allowed takes its text away from the person who was in it.
    if (editing && inside && !this.getSnapshot().state.editing) this.focusCurrent()
    return result
  }

  public setParts(parts: EditableParts): void {
    const previous = this.#parts
    if (!this.#active) return
    if (PARTS.every((name) => parts[name] === previous[name])) return
    const focused = holdsFocus(this.#root) || (this.getSnapshot().state.editing && focusIsNowhere(this.#root.ownerDocument))
    this.#release()
    this.#parts = parts
    this.#validity = this.#connect()
    this.refresh()
    // The text goes on in another field, as when it may have several lines now.
    if (focused && previous.input !== parts.input && this.getSnapshot().state.editing) parts.input.focus()
  }

  public handleEvent(event: EditableEvent): boolean {
    return this.#active && this.#act(() => this.#controller.handleEvent(event)).ok
  }

  public prepareSubmission(): DraftPreparation { return this.#submission.prepare() }

  public focusCurrent(options?: FocusOptions): void {
    if (this.#active) (this.getSnapshot().state.editing ? this.#parts.input : this.#parts.preview).focus(options)
  }

  public refresh(): void {
    if (!this.#active) return
    const { preview, input, editTrigger, submitTrigger, cancelTrigger } = this.#parts
    const { state: { draft, editing } } = this.getSnapshot(), interaction = this.#controller.getInteraction()
    const { label, name } = this.#controller.configuration
    this.#root.dataset['scope'] = 'editable'
    this.#root.dataset['state'] = editing ? 'editing' : 'idle'
    setInteractionAttributes(preview, interaction)
    setInteractionAttributes(input, interaction, true)
    for (const trigger of [editTrigger, submitTrigger, cancelTrigger]) {
      if (trigger !== undefined) setInteractionAttributes(trigger, interaction, true)
    }
    input.readOnly = interaction.readOnly
    if (name !== undefined) input.name = name
    projectAccessibleLabel(input, LABELS, () => label)
    if (!this.#composing && input.value !== draft) input.value = draft
    preview.tabIndex = interaction.disabled ? -1 : 0
    preview.hidden = editing
    input.hidden = !editing
    if (editTrigger !== undefined) editTrigger.hidden = editing
    if (submitTrigger !== undefined) submitTrigger.hidden = !editing
    if (cancelTrigger !== undefined) cancelTrigger.hidden = !editing
    this.#submission(input.form)
  }

  public disconnect(): void {
    if (!this.#active) return
    this.#release()
    this.#active = false
    this.#listeners.remove()
    this.#stopWatching()
  }

  #connect(): DraftValidity {
    const listeners = this.#listeners, { preview, input, editTrigger, submitTrigger, cancelTrigger } = this.#parts
    listeners.add(preview, 'click', () => { this.handleEvent('start-edit') })
    listeners.add(editTrigger, 'click', () => { this.handleEvent('start-edit') })
    listeners.add(submitTrigger, 'click', () => { this.handleEvent('commit') })
    listeners.add(cancelTrigger, 'click', () => { this.handleEvent('cancel') })
    // The text keeps the focus while one of its triggers is pressed. Safari would leave it for nothing else.
    for (const trigger of [submitTrigger, cancelTrigger]) listeners.add(trigger, 'mousedown', (event) => { event.preventDefault() })
    listeners.add(input, 'input', () => { this.#read() })
    listeners.add(input, 'compositionstart', () => { this.#composing = true })
    listeners.add(input, 'compositionend', () => {
      this.#composing = false
      this.#read()
    })
    return new DraftValidity(input as HTMLInputElement, this.#messages, () => ({}))
  }

  /** Lets go of the elements. The root stays with the connection. */
  #release(): void {
    const { preview, input, editTrigger, submitTrigger, cancelTrigger } = this.#parts
    for (const element of [preview, input, editTrigger, submitTrigger, cancelTrigger]) {
      if (element !== undefined) this.#listeners.remove(element)
    }
    this.#composing = false
    this.#validity.settle()
    this.#submission()
    projectAccessibleLabel(input, LABELS, () => undefined)
  }

  readonly #keydown = (event: KeyboardEvent): void => {
    const { preview, input } = this.#parts
    if (this.#composing || !takesKey(event)) return
    const { key, altKey, ctrlKey, metaKey } = event
    const target = event.target === preview ? 'preview'
      : event.target !== input ? 'trigger' : input.tagName === 'TEXTAREA' ? 'lines' : 'input'
    // The Enter that opened an edit is still held down in its text.
    const held = event.repeat && key === 'Enter' && target === 'input'
    if (held || usesKey(this.#act(() => this.#controller.handleKeyboardInput({ key, altKey, ctrlKey, metaKey, target })))) event.preventDefault()
  }

  /** Takes the text that a person has just changed. */
  #read(): void {
    const { value } = this.#parts.input
    if (!this.#active || value === this.getSnapshot().state.draft) return
    // A report is about the text that was refused, so it ends with the next change.
    this.#validity.settle()
    const typed = this.#publish(() => this.#controller.handleEvent({ type: 'input', text: value }))
    if (!typed.ok) this.refresh()
  }

  /** Follows an event with the focus. The preview takes it only from the text, or where the browser took it from there. */
  #act<Outcome extends ReturnType<EditableController['handleEvent']>>(step: () => Outcome): Outcome {
    const root = this.#root, mayFocus = watchFocusTurn(root)
    const inside = holdsFocus(root) || focusIsNowhere(root.ownerDocument)
    const result = this.#publish(step)
    if (!result.ok) {
      if (JUDGED.test(result.error.code)) this.#validity.report(result)
      return result
    }
    this.#validity.settle()
    const follows = result.commands.some(({ type }) => type === 'focus-input' || (type === 'focus-preview' && inside))
    // Within the event that asked for it, or a phone opens no keyboard.
    if (follows && mayFocus()) this.focusCurrent()
    return result
  }

  /** Shows what a step changed, also when a callback of the application failed in it. */
  #publish<Outcome>(step: () => Outcome): Outcome {
    const before = this.getSnapshot()
    try { return step() }
    finally {
      if (this.#active && this.getSnapshot() !== before) {
        this.refresh()
        this.#onUpdate?.()
      }
    }
  }

  #settle(): DraftSettlement {
    const { state } = this.getSnapshot()
    if (!state.editing || this.#parts.input.name === '') return 'settled'
    // A composing field has no settled draft to submit.
    if (this.#composing) return 'refused'
    const result = this.#act(() => this.#controller.handleEvent('commit'))
    if (!result.ok) return 'refused'
    const committed = result.commands.find(({ type }) => type === 'commit')
    return committed?.type !== 'commit' || committed.value === this.getSnapshot().state.value ? 'settled' : 'unanswered'
  }
}

const PARTS = ['preview', 'input', 'editTrigger', 'submitTrigger', 'cancelTrigger'] as const
