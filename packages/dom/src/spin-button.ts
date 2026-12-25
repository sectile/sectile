import type { Result } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import type { QuantizedRange } from '@sectile/core/range'
import { unwrap } from '@sectile/core/result'
import type { RevisionResult, RevisionSnapshot } from '@sectile/core/revision'
import {
  createSpinButtonController as createCoreSpinButtonController,
  type SpinButtonConfiguration as CoreSpinButtonConfiguration,
  type SpinButtonControlledValues,
  type SpinButtonController as CoreSpinButtonController,
  type SpinButtonControllerOptions as CoreSpinButtonControllerOptions,
  type SpinButtonEvent,
  type SpinButtonState,
} from '@sectile/core/spin-button'
import { projectAccessibleLabel, writeAttributes } from './interaction/interaction.attributes.js'
import { takesKey, unsupportedKey, usesKey, type KeyboardInput } from './interaction/keyboard.js'
import { ConnectionListeners } from './internal/connection-listeners.js'
import { withPageConfiguration, type PageConfiguration, type PageConfigured } from './internal/page-configuration.js'
import { writeFieldText } from './text/controlled-input.js'
import { settleDraftOnBlur } from './text/draft-settlement.js'
import { bindDraftSubmission, type DraftPreparation, type DraftSettlement } from './text/draft-submission.js'
import { DraftValidity, type DraftMessageOptions } from './text/draft-validity.js'

export { createPressRepeat, type PressRepeatConnection, type PressRepeatOptions } from './interaction/press-repeat.js'
export type { SpinButtonControlledValues, SpinButtonEvent, SpinButtonPolicies, SpinButtonState } from '@sectile/core/spin-button'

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

/** What an application can change while the spin button is in use. What it leaves out takes its default. */
export interface SpinButtonConfiguration extends CoreSpinButtonConfiguration {
  readonly label?: string
}

export interface SpinButtonControllerOptions
  extends SpinButtonConfiguration, Omit<CoreSpinButtonControllerOptions, keyof CoreSpinButtonConfiguration> {}

export interface SpinButtonKeyboardInput extends KeyboardInput {
  /** Home and End with Shift select the text, as in any other field. */
  readonly shiftKey?: boolean
}

export interface SpinButtonController
  extends Omit<CoreSpinButtonController<SpinButtonKeyboardInput>, 'configure'>,
  PageConfigured<SpinButtonConfiguration, SpinButtonControlledValues, RevisionSnapshot<SpinButtonState>> {}

export interface SpinButtonConnectionOptions extends DraftMessageOptions {
  readonly controller: SpinButtonController
  readonly input: HTMLInputElement
  /** Asked before a step from a key or `handleEvent`, as long as one is left; `cancel` takes it over. */
  readonly onStepRequest?: (details: SpinButtonStepRequestDetails) => void
  readonly onUpdate?: () => void
}

export type SpinButtonOptions = SpinButtonControllerOptions & Omit<SpinButtonConnectionOptions, 'controller'>

export type SpinButtonValueChangeHandler = NonNullable<SpinButtonOptions['onValueChange']>
export type SpinButtonDraftChangeHandler = NonNullable<SpinButtonOptions['onDraftChange']>
export type SpinButtonStepRequestHandler = NonNullable<SpinButtonOptions['onStepRequest']>
export type SpinButtonUpdateHandler = NonNullable<SpinButtonOptions['onUpdate']>

export interface SpinButtonConnection {
  /** The range that is in place now. */
  readonly range: QuantizedRange
  getSnapshot(): RevisionSnapshot<SpinButtonState>
  syncControlledValues(values: SpinButtonControlledValues): Result<RevisionSnapshot<SpinButtonState>>
  /** Puts other bounds and names in the place of the old ones. A typed text stays while it can be edited. */
  configure(configuration: SpinButtonConfiguration, values?: SpinButtonControlledValues): Result<RevisionSnapshot<SpinButtonState>>
  handleEvent(event: SpinButtonEvent): boolean
  /** Commits typed text and waits while the owner of a controlled value answers. False: the field refused the text. */
  prepareSubmission(): DraftPreparation
  focusCurrent(options?: FocusOptions): void
  /** Shows the state again after something else wrote to the input. */
  refresh(): void
  disconnect(): void
}

export function createSpinButtonController(options: SpinButtonControllerOptions): Result<SpinButtonController> {
  const page: PageConfiguration<SpinButtonConfiguration> = { current: options }
  const created = createCoreSpinButtonController<SpinButtonKeyboardInput>(options, {
    toEvent: toSpinButtonEvent,
    toEffect: (command) => command,
    unsupported: unsupportedKey,
  })
  return created.ok ? { ok: true, value: withPageConfiguration(created.value, page) } : created
}

/** Accessibility attributes the spin button connection projects on its input, for server rendering and hydration. */
export function getSpinButtonInputAttributes(controller: SpinButtonController): Readonly<Record<string, string | undefined>> {
  const { range, configuration: { label } } = controller, { value } = controller.getSnapshot().state
  const { disabled, readOnly } = controller.getInteraction()
  return Object.freeze({
    role: 'spinbutton',
    'aria-valuemin': range.lower,
    'aria-valuemax': range.upper,
    'aria-valuenow': value,
    'aria-valuetext': value,
    ...(label === undefined ? {} : { 'aria-label': label }),
    'aria-disabled': String(disabled),
    'aria-readonly': String(readOnly),
  })
}

/** Connects a spin button to its input. */
export function connectSpinButton(options: SpinButtonConnectionOptions): SpinButtonConnection {
  return new DOMSpinButton(options)
}

export function createSpinButton(options: SpinButtonOptions): FacadeConnection<SpinButtonConnection> {
  return unwrap(tryCreateSpinButton(options))
}

export function tryCreateSpinButton(options: SpinButtonOptions): Result<FacadeConnection<SpinButtonConnection>> {
  return createFacadeConnection(options, (connected: SpinButtonOptions): Result<SpinButtonConnection> => {
    const controller = createSpinButtonController(connected)
    return controller.ok ? { ok: true, value: connectSpinButton({ ...connected, controller: controller.value }) } : controller
  })
}

function toSpinButtonEvent({ key, altKey, ctrlKey, metaKey, shiftKey }: SpinButtonKeyboardInput): SpinButtonEvent | null {
  if (altKey === true || ctrlKey === true || metaKey === true) return null
  switch (key) {
    case 'ArrowUp': return 'increment'
    case 'ArrowDown': return 'decrement'
    case 'PageUp': return 'page-up'
    case 'PageDown': return 'page-down'
    case 'Home': return shiftKey === true ? null : 'home'
    case 'End': return shiftKey === true ? null : 'end'
    case 'Enter': return 'commit'
    case 'Escape': return 'cancel'
    default: return null
  }
}

function isStep(event: SpinButtonEvent | null): event is SpinButtonStep {
  return event === 'increment' || event === 'decrement' || event === 'page-up' || event === 'page-down'
}

const LABELS: WeakMap<HTMLElement, string> = /* @__PURE__ */ new WeakMap()
/** The refusals that are about the text. */
const JUDGED = /^spin-button-draft-/u

class DOMSpinButton implements SpinButtonConnection {
  readonly #controller: SpinButtonController
  readonly #input: HTMLInputElement
  readonly #onStepRequest: SpinButtonStepRequestHandler | undefined
  readonly #onUpdate: (() => void) | undefined
  readonly #validity: DraftValidity
  readonly #listeners = new ConnectionListeners()
  readonly #submission = bindDraftSubmission({
    inputs: () => [this.#input], settle: () => this.#settle(), committedText: () => this.getSnapshot().state.value,
  })
  #active = true
  #composing = false
  /** The text that the field and the state last agreed on. Another one in the field has yet to be heard. */
  #heard: string
  /** Whether the owner has yet to answer to the text that was typed. */
  #answering = false

  public constructor({ controller, input, message, onStepRequest, onUpdate }: SpinButtonConnectionOptions) {
    this.#controller = controller
    this.#input = input
    this.#onStepRequest = onStepRequest
    this.#onUpdate = onUpdate
    this.#heard = input.value
    this.#validity = new DraftValidity(input, { message }, () => {
      const { lower, upper, step } = controller.range
      return { min: lower, max: upper, step }
    })
    const listeners = this.#listeners
    listeners.add(input, 'input', (event) => { if (!this.#composing && !(event as InputEvent).isComposing) this.#read() })
    listeners.add(input, 'compositionstart', () => { this.#composing = true })
    listeners.add(input, 'compositionend', () => {
      this.#composing = false
      this.#read()
    })
    listeners.add(input, 'keydown', this.#keydown)
    listeners.add(input, 'blur', () => {
      if (!this.#composing) settleDraftOnBlur(() => this.handleEvent('commit'), () => this.handleEvent('cancel'))
    })
    this.#project()
  }

  public get range(): QuantizedRange { return this.#controller.range }
  public getSnapshot(): RevisionSnapshot<SpinButtonState> { return this.#controller.getSnapshot() }

  public syncControlledValues(values: SpinButtonControlledValues): Result<RevisionSnapshot<SpinButtonState>> {
    return this.#publish(() => this.#controller.syncControlledValues(values))
  }

  public configure(
    configuration: SpinButtonConfiguration, values?: SpinButtonControlledValues,
  ): Result<RevisionSnapshot<SpinButtonState>> {
    return this.#publish(() => this.#controller.configure(configuration, values))
  }

  public handleEvent(event: SpinButtonEvent): boolean {
    return this.#active && (!isStep(event) || this.#requestStep(event)) && this.#act(() => this.#controller.handleEvent(event)).ok
  }

  public prepareSubmission(): DraftPreparation { return this.#submission.prepare() }
  public focusCurrent(options?: FocusOptions): void { if (this.#active) this.#input.focus(options) }

  public refresh(): void {
    if (!this.#active) return
    this.#heard = this.#input.value
    this.#project()
  }

  public disconnect(): void {
    if (!this.#active) return
    this.#active = false
    this.#listeners.remove()
    this.#submission()
    this.#validity.settle()
  }

  readonly #keydown = (event: KeyboardEvent): void => {
    if (this.#composing || !takesKey(event)) return
    const { key, altKey, ctrlKey, metaKey, shiftKey } = event, pressed = { key, altKey, ctrlKey, metaKey, shiftKey }
    const step = toSpinButtonEvent(pressed), taken = isStep(step) && !this.#requestStep(step)
    if (taken || usesKey(this.#act(() => this.#controller.handleKeyboardInput(pressed)))) event.preventDefault()
  }

  /** Asks the owner before one step. False when the owner took it over, or when it ended this connection. */
  #requestStep(step: SpinButtonStep): boolean {
    const { disabled, readOnly } = this.#controller.getInteraction()
    if (this.#onStepRequest === undefined || disabled || readOnly || !this.#controller.canStep(step)) return true
    const { value, draft } = this.getSnapshot().state
    let taken = false, asking = true
    try {
      this.#onStepRequest(Object.freeze({ step, value, draft, cancel(): void { if (asking) taken = true } }))
    } finally { asking = false }
    if (!this.#active) return false
    if (taken && this.getSnapshot().state.draft !== null) this.handleEvent('cancel')
    return !taken
  }

  /** Takes the text that a person or the browser has just changed. */
  #read(): void {
    const { value } = this.#input
    // Some browsers tell of the end of a composition twice.
    if (value === this.#heard && value === this.#text()) return
    this.#heard = value
    this.#answering = true
    // A report is about the text that was refused, so it ends with the next change.
    this.#validity.settle()
    try { this.#publish(() => this.#controller.handleEvent({ type: 'input', text: value })) }
    finally {
      // An owner renders in a microtask that was asked for before this one.
      queueMicrotask(() => {
        this.#answering = false
        if (this.#active) this.#projectText()
      })
    }
  }

  /** Handles what is no typed text. It ends the wait for an answer to one, so the field shows at once what became of it. */
  #act(step: () => RevisionResult<SpinButtonState, never>): RevisionResult<SpinButtonState, never> {
    this.#answering = false
    const result = this.#publish(step)
    if (result.ok) this.#validity.settle()
    else if (JUDGED.test(result.error.code)) this.#validity.report(result)
    return result
  }

  /** Shows what a step changed, also when a callback of the application failed in it. */
  #publish<Outcome>(step: () => Outcome): Outcome {
    const before = this.getSnapshot()
    try { return step() }
    finally {
      if (this.#active && this.getSnapshot() !== before) {
        this.#project()
        this.#onUpdate?.()
      }
    }
  }

  #settle(): DraftSettlement {
    const { value: held, draft } = this.getSnapshot().state
    if (draft === null || this.#input.name === '') return 'settled'
    // A composing field has no settled text to submit.
    if (this.#composing) return 'refused'
    const typed = this.#controller.getDraftValue()
    if (!this.handleEvent('commit')) return 'refused'
    const { state } = this.getSnapshot()
    // The owner of the text may still show it, which says nothing about a value that stays the same.
    return state.value === typed && (state.draft === null || typed === held) ? 'settled' : 'unanswered'
  }

  #text(): string {
    const { value, draft } = this.getSnapshot().state
    return draft ?? value
  }

  #project(): void {
    const input = this.#input, { disabled, readOnly } = this.#controller.getInteraction()
    const { 'aria-label': label, ...attributes } = getSpinButtonInputAttributes(this.#controller)
    writeAttributes(input, attributes)
    projectAccessibleLabel(input, LABELS, () => label)
    input.disabled = disabled
    input.readOnly = readOnly
    if (this.getSnapshot().state.draft === null) this.#validity.settle()
    this.#projectText()
    this.#submission(input.form)
  }

  #projectText(): void {
    const input = this.#input, text = this.#text()
    if (this.#composing || this.#answering) return
    if (input.value !== this.#heard && text === this.#heard) return
    writeFieldText(input, text)
    this.#heard = text
  }
}
