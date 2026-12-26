import type { CoreErrorCode, Result } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import {
  createNumberFieldController as createCoreNumberFieldController,
  type NumberFieldCommand,
  type NumberFieldConfiguration as CoreNumberFieldConfiguration,
  type NumberFieldControlledValues,
  type NumberFieldController as CoreNumberFieldController,
  type NumberFieldControllerOptions as CoreNumberFieldControllerOptions,
  type NumberFieldEvent,
  type NumberFieldState,
} from '@sectile/core/number-field'
import { unwrap } from '@sectile/core/result'
import type { RevisionSnapshot } from '@sectile/core/revision'
import { unsupportedKey, type KeyboardInput } from './interaction/keyboard.js'
import { withPageConfiguration, type PageConfiguration, type PageConfigured } from './internal/page-configuration.js'
import { draftDetails, type FormControlIssueDetails } from './text/draft-validity.js'
import { readSubmittedText, toFieldKeyEvent, type FieldInputConnection, type FieldInputOptions, type FieldPageOptions } from './text/field-input.js'
import { DOMNumberInput, getNumberInputAttributes, readInputText } from './text/number-input.js'

export type { NumberFieldControlledValues, NumberFieldState, NumberFieldValueChangeDetails } from '@sectile/core/number-field'

/** What an application can change while the field is in use. What it leaves out takes its default. */
export interface NumberFieldConfiguration extends CoreNumberFieldConfiguration {
  /** Takes the place of `required` in the policies. */
  readonly required?: boolean
  readonly label?: string
  /** The keys that a screen keyboard offers. Defaults to those of a decimal, or to all while there is an evaluator. */
  readonly inputMode?: 'decimal' | 'text'
}

export interface NumberFieldControllerOptions
  extends NumberFieldConfiguration, Omit<CoreNumberFieldControllerOptions, keyof CoreNumberFieldConfiguration> {}

export interface NumberFieldController
  extends Omit<CoreNumberFieldController<KeyboardInput, NumberFieldCommand>, 'configure'>,
  PageConfigured<NumberFieldConfiguration, NumberFieldControlledValues, RevisionSnapshot<NumberFieldState>> {
  /** What the input shows while nobody edits it: the settled value in the format, or a text that is still a draft. */
  getInputText(): string
  /** What a form reads now: the value that the text stands for as a plain decimal, or a text that stands for none as it is. */
  getSubmittedText(): string
}

/**
 * With a `format` in its policies the input shows a settled value in it, and the text to edit while it has the focus.
 * Its form reads a plain decimal, whatever the input shows.
 */
export type NumberFieldConnectionOptions = FieldInputOptions<NumberFieldController>
export type NumberFieldOptions = NumberFieldControllerOptions & FieldPageOptions

export type NumberFieldValueChangeHandler = NonNullable<NumberFieldOptions['onValueChange']>
export type NumberFieldInputStateChangeHandler = NonNullable<NumberFieldOptions['onInputStateChange']>
export type NumberFieldUpdateHandler = NonNullable<NumberFieldOptions['onUpdate']>

export interface NumberFieldConnection
  extends FieldInputConnection<NumberFieldState, NumberFieldEvent, NumberFieldConfiguration, NumberFieldControlledValues, CoreErrorCode> {
  getValue(): string | null
}

export function createNumberFieldController(options: NumberFieldControllerOptions): Result<NumberFieldController> {
  const page: PageConfiguration<NumberFieldConfiguration> = { current: options }
  const created = createCoreNumberFieldController<KeyboardInput, NumberFieldCommand>({ ...options, policies: policiesOf(options) }, {
    toEvent: toFieldKeyEvent,
    toEffect: (command) => command,
    unsupported: unsupportedKey,
  })
  if (!created.ok) return created
  const { value: controller } = created
  return { ok: true, value: withPageConfiguration({
    ...controller,
    configure: (next: NumberFieldConfiguration, values?: NumberFieldControlledValues) =>
      controller.configure({ ...next, policies: policiesOf(next) }, values),
    getInputText: () => readInputText(controller, page.current.policies?.format),
    getSubmittedText: () => readSubmittedText(controller, ({ value }) => value, (value) => value),
  }, page) }
}

/** Accessibility attributes the number field connection projects on its input, for server rendering and hydration. */
export function getNumberFieldInputAttributes(controller: NumberFieldController): Readonly<Record<string, string | undefined>> {
  const { inputMode, policies } = controller.configuration
  return getNumberInputAttributes(controller, inputMode ?? (policies?.evaluator === undefined ? 'decimal' : 'text'))
}

/** Connects a number field to its input. */
export function connectNumberField(options: NumberFieldConnectionOptions): NumberFieldConnection {
  return new DOMNumberField(options)
}

export function createNumberField(options: NumberFieldOptions): FacadeConnection<NumberFieldConnection> {
  return unwrap(tryCreateNumberField(options))
}

export function tryCreateNumberField(options: NumberFieldOptions): Result<FacadeConnection<NumberFieldConnection>> {
  return createFacadeConnection(options, ({ input, message, onUpdate, ...rules }: NumberFieldOptions): Result<NumberFieldConnection> => {
    const controller = createNumberFieldController(rules)
    return controller.ok ? { ok: true, value: connectNumberField({ controller: controller.value, input, message, onUpdate }) } : controller
  })
}

function policiesOf({ policies = {}, required }: NumberFieldConfiguration): NonNullable<NumberFieldConfiguration['policies']> {
  return required === undefined ? policies : { ...policies, required }
}

class DOMNumberField extends DOMNumberInput<NumberFieldController, NumberFieldEvent> implements NumberFieldConnection {
  public constructor(options: NumberFieldConnectionOptions) {
    super(options)
    this.connect()
  }

  public getValue(): string | null { return this.getSnapshot().state.value }

  public hold(): string { return this.getValue() ?? '' }
  protected attributes(): Readonly<Record<string, string | undefined>> { return getNumberFieldInputAttributes(this.controller) }

  protected describe(): FormControlIssueDetails {
    const { policies } = this.controller.configuration
    return draftDetails(policies, (bound) => policies?.format?.format(bound) ?? bound)
  }

  protected override project(): void {
    const { policies, required = policies?.required } = this.controller.configuration
    this.input.required = required ?? false
  }
}
