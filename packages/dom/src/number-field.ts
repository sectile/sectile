import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { Result } from '@sectile/core'
import type { RevisionSnapshot } from '@sectile/core/revision'
import { sameTextEditingState, type TextEditingState } from '@sectile/core/text'
import {
  applyNumberFieldEvent,
  tryCreateNumberFieldState,
  type NumberFieldCommand,
  type NumberFieldEvent,
  type NumberFieldPolicies,
  type NumberFieldState,
} from '@sectile/core/number-field'
import { createSemanticController, type SemanticController } from '@sectile/core/adapter-runtime'
import { permitsInteraction } from '@sectile/core/interaction'
import { setInteractionAttributes } from './interaction/interaction.attributes.js'
import { ConnectionListeners } from './internal/connection-listeners.js'
import { DOMTextElementBinding } from './text/element-binding.js'
import { cancelDraftOnEscape, settleDraftOnBlur } from './text/draft-settlement.js'
import { bindDraftSubmission, settleDraft, type DraftPreparation, type DraftSettlement } from './text/draft-submission.js'
import { DraftValidity, draftDetails, type DraftMessageOptions } from './text/draft-validity.js'
import { FieldTextSettlement } from './text/controlled-input.js'
import { FormattedText } from './text/formatted-text.js'
import { toTextEvent, type TextInput } from './text.js'

export interface NumberFieldValueChangeDetails {
  readonly value: string | null
  readonly expression: string
}

export interface NumberFieldInputStateChangeDetails {
  readonly value: TextEditingState
  readonly previousValue: TextEditingState
}

export interface NumberFieldOptions extends DraftMessageOptions {
  readonly input: HTMLInputElement
  /**
   * With a `format` the input shows a settled value in it, and the text to edit while it has the focus. Its form still
   * submits plain decimal text.
   */
  readonly policies?: NumberFieldPolicies
  readonly value?: string | null
  readonly defaultValue?: string | null
  readonly inputState?: TextEditingState
  readonly defaultInputState?: TextEditingState
  readonly disabled?: boolean
  readonly readOnly?: boolean
  readonly required?: boolean
  readonly label?: string
  readonly inputMode?: 'decimal' | 'text'
  readonly onValueChange?: (details: NumberFieldValueChangeDetails) => void
  readonly onInputStateChange?: (details: NumberFieldInputStateChangeDetails) => void
  readonly onUpdate?: () => void
}

export type NumberFieldValueChangeHandler = NonNullable<NumberFieldOptions['onValueChange']>
export type NumberFieldInputStateChangeHandler = NonNullable<NumberFieldOptions['onInputStateChange']>
export type NumberFieldUpdateHandler = NonNullable<NumberFieldOptions['onUpdate']>

export interface NumberFieldControlledValues {
  readonly value?: string | null
  readonly inputState?: TextEditingState
}

export interface NumberFieldConnection {
  getSnapshot(): RevisionSnapshot<NumberFieldState>
  getText(): string
  getValue(): string | null
  syncControlledValues(values: NumberFieldControlledValues): Result<RevisionSnapshot<NumberFieldState>>
  handleEvent(event: NumberFieldEvent): boolean
  /** Commits typed text and waits while the owner of a controlled value answers. False: the field refused the text. */
  prepareSubmission(): DraftPreparation
  refresh(): void
  disconnect(): void
}

export function createNumberField(options: NumberFieldOptions): FacadeConnection<NumberFieldConnection> {
  return unwrap(tryCreateNumberField(options))
}

export function tryCreateNumberField(options: NumberFieldOptions): Result<FacadeConnection<NumberFieldConnection>> {
  return createFacadeConnection(options, tryCreateNumberFieldConnection)
}

function tryCreateNumberFieldConnection(options: NumberFieldOptions): Result<NumberFieldConnection> {
  const valueControlled = options.value !== undefined
  const inputControlled = options.inputState !== undefined
  const required = options.required ?? options.policies?.required
  const policies: NumberFieldPolicies = Object.freeze({
    ...options.policies,
    ...(required === undefined ? {} : { required }),
  })
  const runtime = createSemanticController<NumberFieldState, NumberFieldEvent, NumberFieldCommand, NumberFieldCommand>({
    initial: tryCreateNumberFieldState(
      options.value !== undefined ? options.value : options.defaultValue ?? null,
      options.inputState !== undefined ? options.inputState : options.defaultInputState,
      policies.format,
    ),
    reducer: (state, event) => applyNumberFieldEvent(state, event, policies),
    reconcile: (previous, proposed) => tryCreateNumberFieldState(
      valueControlled ? previous.value : proposed.value,
      inputControlled ? previous.inputState : proposed.inputState,
    ),
    notify: (previous, proposed) => {
      if (!sameTextEditingState(previous.inputState, proposed.inputState)) {
        options.onInputStateChange?.(Object.freeze({
          value: proposed.inputState,
          previousValue: previous.inputState,
        }))
      }
    },
    toEffect: (command) => command,
    interaction: options,
  })
  return runtime.ok
    ? { ok: true, value: new DOMNumberField(options, runtime.value, valueControlled, inputControlled) }
    : runtime
}

class DOMNumberField implements NumberFieldConnection {
  readonly #options: NumberFieldOptions
  readonly #listeners = new ConnectionListeners()
  readonly #runtime: SemanticController<NumberFieldState, NumberFieldEvent, NumberFieldCommand>
  readonly #valueControlled: boolean
  readonly #inputControlled: boolean
  readonly #settlement: FieldTextSettlement
  readonly #formatted: FormattedText | undefined
  readonly #binding: DOMTextElementBinding
  readonly #validity: DraftValidity
  readonly #submission = bindDraftSubmission({ inputs: () => [this.#options.input], settle: () => this.#settle(), committedText: () => this.#committedText() })
  readonly #keydown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || this.#binding.isComposing || event.isComposing) return
    if (event.key === 'Enter') {
      event.preventDefault()
      this.handleEvent('commit')
    } else if (event.key === 'Escape') {
      cancelDraftOnEscape(event, this.#editable() && this.#hasDraft(), () => this.handleEvent('cancel'))
    }
  }
  readonly #blur = (): void => {
    if (!this.#binding.isComposing && this.#hasDraft()) settleDraftOnBlur(() => this.handleEvent('commit'), () => this.handleEvent('cancel'))
    this.#formatted?.leave()
  }

  #hasDraft(): boolean { return this.#binding.hasDraft(this.#committedText()) }
  #committedText(): string {
    const value = this.getValue()
    return value === null ? '' : this.#options.policies?.format?.edit(value) ?? value
  }
  #editable(): boolean {
    return permitsInteraction({ disabled: this.#options.disabled ?? false, readOnly: this.#options.readOnly ?? false }, 'mutate')
  }

  public constructor(
    options: NumberFieldOptions,
    runtime: SemanticController<NumberFieldState, NumberFieldEvent, NumberFieldCommand>,
    valueControlled: boolean,
    inputControlled: boolean,
  ) {
    this.#options = options
    this.#runtime = runtime
    this.#valueControlled = valueControlled
    this.#inputControlled = inputControlled
    this.#settlement = new FieldTextSettlement(options.input)
    const format = options.policies?.format
    this.#validity = new DraftValidity(options.input, options, () => draftDetails(options.policies, value => format?.format(value) ?? value))
    if (format !== undefined) this.#formatted = new FormattedText({
      element: options.input, format, editable: () => this.#editable(),
      getText: () => this.getText(), getCommittedText: () => this.#committedText(), render: () => this.#binding.render(),
    }, this.#listeners)
    this.#binding = new DOMTextElementBinding({
      element: options.input,
      getState: () => this.getSnapshot().state.inputState,
      dispatch: (input) => this.#handleTextInput(input),
      shown: () => this.#formatted?.shown ?? null,
    })
    this.#listeners.add(options.input, 'keydown', this.#keydown)
    this.#listeners.add(options.input, 'blur', this.#blur)
    this.refresh()
  }

  public getSnapshot(): RevisionSnapshot<NumberFieldState> {
    return this.#runtime.getSnapshot()
  }

  public getText(): string {
    return this.getSnapshot().state.inputState.snapshot.text
  }

  public getValue(): string | null {
    return this.getSnapshot().state.value
  }

  public syncControlledValues(values: NumberFieldControlledValues): Result<RevisionSnapshot<NumberFieldState>> {
    if (this.#valueControlled !== (values.value !== undefined)
      || this.#inputControlled !== (values.inputState !== undefined)) {
      return { ok: false, error: { class: 'construction', code: 'controlled-shape-mismatch', message: 'Controlled number field values must preserve their construction-time shape.' } }
    }
    const state = this.getSnapshot().state
    const value = this.#valueControlled ? values.value as string | null : state.value
    const normalized = tryCreateNumberFieldState(value, undefined, this.#options.policies?.format)
    if (!normalized.ok) return normalized
    const result = this.#runtime.replace(tryCreateNumberFieldState(
      value,
      this.#inputControlled
        ? values.inputState as TextEditingState
        : this.#settlement.settle(state.inputState, this.#committedText(), normalized.value.inputState.snapshot.text),
    ))
    if (result.ok) {
      if (this.getText() === this.#committedText()) this.#validity.settle()
      this.refresh()
      this.#options.onUpdate?.()
    }
    return result
  }

  public handleEvent(event: NumberFieldEvent): boolean {
    const result = this.#runtime.handle(event)
    // Only a commit reads the typed text; a refused command says nothing about it.
    if (result.ok || event === 'commit') this.#validity.report(result)
    if (result.ok) {
      for (const command of result.commands) {
        if (command.type === 'value-committed') {
          this.#settlement.propose(this.getText())
          this.#options.onValueChange?.(Object.freeze({ value: command.value, expression: command.expression }))
        }
      }
      this.refresh()
      this.#options.onUpdate?.()
    }
    return result.ok
  }

  public prepareSubmission(): DraftPreparation { return this.#submission.prepare() }

  #settle(): DraftSettlement {
    if (!this.#editable() || this.#options.input.name === '') return 'settled'
    if (this.#binding.isComposing) return 'refused'
    return settleDraft(() => this.getText() === this.#committedText(), () => this.handleEvent('commit'), this.#valueControlled)
  }

  public refresh(): void {
    const input = this.#options.input
    input.type = 'text'
    input.inputMode = this.#options.inputMode ?? 'decimal'
    input.required = this.#options.required ?? this.#options.policies?.required ?? false
    setInteractionAttributes(input, this.#options, true, true)
    if (this.#options.label !== undefined) input.setAttribute('aria-label', this.#options.label)
    this.#binding.render()
    if (this.#editable()) this.#submission(input.form)
    this.#formatted?.refresh()
  }

  public disconnect(): void {
    this.#submission()
    this.#formatted?.disconnect()
    this.#validity.settle()
    this.#binding.disconnect()
    this.#listeners.remove()
  }

  #handleTextInput(input: TextInput): boolean {
    const event = toTextEvent(input)
    return event !== null && this.handleEvent({ type: 'text', event })
  }

}
