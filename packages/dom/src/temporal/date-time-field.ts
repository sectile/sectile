import { unwrap } from '@sectile/core/result'
import { permitsInteraction } from '@sectile/core/interaction'
import { createDOMTemporalController, createDOMTemporalFacadeConnection, type DOMTemporalController, type DOMTemporalResult } from './internal/temporal.result.js'
import type { RevisionSnapshot } from '@sectile/core/revision'
import { sameTextEditingState, type TextEditingState } from '@sectile/core/text'
import {
  applyDateTimeFieldEvent,
  dateTimeFieldMaximum,
  dateTimeFieldNumericSegment,
  formatDateTimeFieldValue,
  parseDateTimeFieldValue,
  parseLenientDateTimeFieldValue,
  compareDateTimeValues,
  tryCreateDateTimeFieldState,
  type DateTimeFieldCommand,
  type DateTimeFieldEvent,
  type DateTimeFieldPolicies,
  type DateTimeFieldState,
  type DateTimeValue,
  type DateTimeFieldFormat,
} from '@sectile/temporal/date-time-field'
import { type FacadeConnection } from '@sectile/core/adapter-runtime'
import { setInteractionAttributes } from '../interaction/interaction.attributes.js'
import { TemporalFieldBinding, pastedFieldValue } from './internal/field-binding.js'
import { cancelDraftOnEscape, settleDraftOnBlur } from '../text/draft-settlement.js'
import { bindDraftSubmission, settleDraft, type DraftPreparation, type DraftSettlement } from '../text/draft-submission.js'
import { DraftValidity, draftDetails, type DraftMessageOptions } from '../text/draft-validity.js'
import { FieldTextSettlement, nativeFieldSelectionEvent } from '../text/controlled-input.js'
import { toTextEvent, type TextInput } from '../text.js'
import { getDateFieldPlaceholder } from './date-field.js'
import { getTimeFieldPlaceholder } from './time-field.js'

export { formatDateTimeRange, formatDateTimeValue } from '@sectile/temporal/date-time-field'
export type { DateTimeRange, DateTimeValue } from '@sectile/temporal/date-time-field'

export function getDateTimeFieldPlaceholder(format?: DateTimeFieldFormat): string {
  if (format === undefined) return 'YYYY-MM-DDTHH:mm'
  const date = getDateFieldPlaceholder(format.date), time = getTimeFieldPlaceholder(format.time)
  return format.order[0] === 'date' ? date + format.separator + time : time + format.separator + date
}

export interface DateTimeFieldOptions extends DraftMessageOptions {
  readonly input: HTMLInputElement
  readonly policies?: DateTimeFieldPolicies
  readonly value?: DateTimeValue | null
  readonly defaultValue?: DateTimeValue | null
  readonly inputState?: TextEditingState
  readonly defaultInputState?: TextEditingState
  readonly disabled?: boolean
  readonly readOnly?: boolean
  readonly required?: boolean
  readonly label?: string
  readonly native?: boolean
  readonly format?: DateTimeFieldFormat
  readonly prepareForm?: false
  readonly onValueChange?: (value: DateTimeValue | null) => boolean | void
  readonly onInputStateChange?: (value: TextEditingState, previousValue: TextEditingState) => void
  readonly onUpdate?: () => void
}

export type DateTimeFieldValueChangeHandler = NonNullable<DateTimeFieldOptions['onValueChange']>
export type DateTimeFieldInputStateChangeHandler = NonNullable<DateTimeFieldOptions['onInputStateChange']>
export type DateTimeFieldUpdateHandler = NonNullable<DateTimeFieldOptions['onUpdate']>

export interface DateTimeFieldControlledValues {
  readonly value?: DateTimeValue | null
  readonly inputState?: TextEditingState
}

export interface DateTimeFieldConnection {
  getActive(): boolean
  suspend(): void
  resume(): void
  getSnapshot(): RevisionSnapshot<DateTimeFieldState>
  getText(): string
  getValue(): DateTimeValue | null
  syncControlledValues(values: DateTimeFieldControlledValues): DOMTemporalResult<RevisionSnapshot<DateTimeFieldState>>
  handleEvent(event: DateTimeFieldEvent): boolean
  prepareSubmission(): DraftPreparation
  replaceDraft(value: DateTimeValue | null): boolean
  refresh(): void
  disconnect(): void
}

export function createDateTimeField(
  options: DateTimeFieldOptions,
): FacadeConnection<DateTimeFieldConnection> {
  return unwrap(tryCreateDateTimeField(options))
}

export function tryCreateDateTimeField(
  options: DateTimeFieldOptions,
): DOMTemporalResult<FacadeConnection<DateTimeFieldConnection>> {
  return createDOMTemporalFacadeConnection(options, construct)
}

function construct(options: DateTimeFieldOptions): DOMTemporalResult<DateTimeFieldConnection> {
  const valueControlled = options.value !== undefined
  const inputControlled = options.inputState !== undefined
  const format = options.native === true ? undefined : options.format
  const policies = Object.freeze({
    ...options.policies,
    ...(options.required === undefined ? {} : { required: options.required }),
  })
  const runtime = createDOMTemporalController<
    DateTimeFieldState,
    DateTimeFieldEvent,
    DateTimeFieldCommand,
    DateTimeFieldCommand
  >({
    initial: tryCreateDateTimeFieldState(
      options.value !== undefined ? options.value : options.defaultValue ?? null,
      options.inputState !== undefined ? options.inputState : options.defaultInputState,
      format,
    ),
    reducer: (state, event) => applyDateTimeFieldEvent(state, event, policies),
    reconcile: (previous, proposed) => tryCreateDateTimeFieldState(
      valueControlled ? previous.value : proposed.value,
      inputControlled ? previous.inputState : proposed.inputState,
      format,
    ),
    notify: (previous, proposed) => {
      if (!sameTextEditingState(previous.inputState, proposed.inputState)) {
        options.onInputStateChange?.(proposed.inputState, previous.inputState)
      }
    },
    toEffect: (command) => command,
    interaction: options,
  })
  return runtime.ok
    ? { ok: true, value: new DOMDateTimeField(options, runtime.value, valueControlled, inputControlled) }
    : runtime
}

class DOMDateTimeField implements DateTimeFieldConnection {
  readonly #options: DateTimeFieldOptions
  readonly #runtime: DOMTemporalController<DateTimeFieldState, DateTimeFieldEvent, DateTimeFieldCommand>
  readonly #valueControlled: boolean
  readonly #inputControlled: boolean
  readonly #settlement: FieldTextSettlement
  readonly #binding: TemporalFieldBinding
  readonly #editable: boolean
  readonly #validity: DraftValidity
  readonly #submission = bindDraftSubmission({ inputs: () => [this.#options.input], settle: () => this.#settle(), committedText: () => this.#committedText() })

  readonly #keydown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || !this.getActive() || !this.#editable || this.#binding.isComposing || event.isComposing) return
    if (this.#options.native === true && (event.key.startsWith('Arrow') || event.key === 'Home' || event.key === 'End')) return
    const semantic = event.key === 'ArrowUp'
      ? 'increment-segment'
      : event.key === 'ArrowDown'
        ? 'decrement-segment'
        : event.key === 'Enter'
          ? 'commit'
          : event.key === 'Escape'
            ? 'cancel'
            : null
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
    return value === null ? '' : formatDateTimeFieldValue(value, format)
  }

  public constructor(
    options: DateTimeFieldOptions,
    runtime: DOMTemporalController<DateTimeFieldState, DateTimeFieldEvent, DateTimeFieldCommand>,
    valueControlled: boolean,
    inputControlled: boolean,
  ) {
    this.#options = options
    this.#runtime = runtime
    this.#valueControlled = valueControlled
    this.#inputControlled = inputControlled
    this.#settlement = new FieldTextSettlement(options.input)
    this.#validity = new DraftValidity(options.input, options, () => {
      const { format } = this.getSnapshot().state
      return draftDetails(options.policies, value => formatDateTimeFieldValue(value, format), options.native === true ? '' : getDateTimeFieldPlaceholder(format))
    })
    this.#editable = permitsInteraction({ disabled: options.disabled ?? false, readOnly: options.readOnly ?? false }, 'mutate')
    this.#binding = new TemporalFieldBinding({
      element: options.input,
      getState: () => this.getSnapshot().state.inputState,
      dispatch: (input) => this.#text(input),
      keydown: this.#keydown, blur: this.#blur,
      ...(this.#editable && options.native !== true ? { segments: {
        maximum: () => dateTimeFieldMaximum(options.format),
        at: (text, offset, key) => dateTimeFieldNumericSegment(text, offset, options.format, key),
      }, paste: text => this.#paste(text) } : {}),
    })
    this.refresh()
  }
  public getActive(): boolean { return this.#binding.isActive }
  public suspend(): void { this.#submission(); this.#binding.suspend() }
  public resume(): void { this.#binding.resume(); try { if (this.getActive()) this.refresh() } catch (error) { this.suspend(); throw error } }

  public getSnapshot(): RevisionSnapshot<DateTimeFieldState> {
    return this.#runtime.getSnapshot()
  }

  public getText(): string {
    return this.getSnapshot().state.inputState.snapshot.text
  }

  public getValue(): DateTimeValue | null {
    return this.getSnapshot().state.value
  }

  public syncControlledValues(
    values: DateTimeFieldControlledValues,
  ): DOMTemporalResult<RevisionSnapshot<DateTimeFieldState>> {
    if (
      this.#valueControlled !== (values.value !== undefined)
      || this.#inputControlled !== (values.inputState !== undefined)
    ) {
      return {
        ok: false,
        error: {
          class: 'construction',
          code: 'controlled-shape-mismatch',
          message: 'Controlled date-time field values must preserve their construction-time shape.',
        },
      }
    }
    const state = this.getSnapshot().state
    const value = this.#valueControlled ? values.value as DateTimeValue | null : state.value
    const admitted = tryCreateDateTimeFieldState(value, this.#inputControlled ? values.inputState : state.inputState, state.format)
    if (!admitted.ok) return admitted
    const next = admitted.value.value
    const inputState = this.#inputControlled
      ? values.inputState as TextEditingState
      : this.#settlement.settle(
        state.inputState,
        this.#committedText(),
        next === null ? '' : formatDateTimeFieldValue(next, state.format),
      )
    const result = this.#runtime.replace(tryCreateDateTimeFieldState(
      next,
      inputState,
      state.format,
    ))
    if (result.ok) {
      if (this.getText() === this.#committedText()) this.#validity.settle()
      this.refresh()
      this.#options.onUpdate?.()
    }
    return result
  }

  public handleEvent(event: DateTimeFieldEvent): boolean {
    const previous = this.getSnapshot()
    const result = this.#runtime.handle(event)
    this.#validity.report(result)
    if (result.ok) {
      for (const command of result.commands) {
        if (command.type !== 'value-committed') continue
        this.#settlement.propose(this.getText())
        if (this.#options.onValueChange?.(command.value) === false) {
          this.#settlement.propose(null)
          this.#runtime.replace({ ok: true, value: previous.state })
          this.refresh()
          this.#validity.report({ ok: false, error: { code: 'unavailable', message: 'The parent control rejected the date-time value.' } })
          this.#options.onUpdate?.()
          return false
        }
      }
      this.refresh()
      this.#options.onUpdate?.()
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
    const parsed = parseDateTimeFieldValue(format === undefined ? text.trim() : text, format)
    return parsed.ok && value !== null && compareDateTimeValues(value, parsed.value) === 0
  }

  public replaceDraft(value: DateTimeValue | null): boolean {
    if (this.#binding.isComposing) return false
    const update = this.#runtime.replace(tryCreateDateTimeFieldState(value, undefined, this.getSnapshot().state.format))
    if (update.ok) { this.#validity.report(); this.refresh(); this.#options.onUpdate?.() }
    return update.ok
  }

  public refresh(): void {
    const input = this.#options.input
    input.type = this.#options.native === true ? 'datetime-local' : 'text'
    input.inputMode = this.#options.native === true ? '' : 'text'
    const placeholder = this.#options.native === true ? '' : getDateTimeFieldPlaceholder(this.getSnapshot().state.format)
    if (input.placeholder !== placeholder) input.placeholder = placeholder
    input.required = this.#options.required ?? this.#options.policies?.required ?? false
    setInteractionAttributes(input, this.#options, true, true)
    if (this.#options.label !== undefined) input.setAttribute('aria-label', this.#options.label)
    this.#binding.render()
    if (this.#editable && this.#options.prepareForm !== false && this.getActive()) this.#submission(input.form)
  }

  public disconnect(): void {
    this.#submission()
    this.#validity.settle()
    this.#binding.disconnect()
  }

  #text(input: TextInput): boolean {
    const event = toTextEvent(input)
    return event !== null && this.handleEvent({ type: 'text', event })
  }

  #paste(text: string): boolean {
    const value = pastedFieldValue(text, this.getSnapshot().state.format, parseDateTimeFieldValue, parseLenientDateTimeFieldValue)
    return value !== undefined && this.handleEvent({ type: 'set-value', value })
  }

  #syncSelection(): void {
    this.handleEvent({ type: 'text', event: nativeFieldSelectionEvent(this.#options.input) })
  }
}
