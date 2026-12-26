/** The input of a field that holds one number, alone or as the amount of a unit. It can show a settled number in a format. */
import type { InteractionState } from '@sectile/core/interaction'
import type { NumberFieldFormat } from '@sectile/core/number-field'
import type { RevisionSnapshot } from '@sectile/core/revision'
import { DOMFieldInput, type FieldInputController, type FieldInputOptions, type FieldInputState } from './field-input.js'
import { FormattedText } from './formatted-text.js'

/** What the input of a field shows while nobody edits it: the settled value in the format, or a text that is still a draft. */
export function readInputText(
  controller: { getSnapshot(): RevisionSnapshot<FieldInputState>; getValueText(): string }, format: NumberFieldFormat | undefined,
): string {
  const { text } = controller.getSnapshot().state.inputState.snapshot
  const value = format === undefined || text !== controller.getValueText() ? null : format.read(text)
  return value === null ? text : (format as NumberFieldFormat).format(value)
}

/** What the input of a field says beside its text. States that do not apply are left out. */
export function getNumberInputAttributes(
  controller: { getInteraction(): InteractionState; readonly configuration: { readonly label?: string } },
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

export abstract class DOMNumberInput<Controller extends FieldInputController & { getInputText(): string }, Event> extends DOMFieldInput<Controller, Event> {
  readonly #formatted: FormattedText

  protected constructor(options: FieldInputOptions<Controller>) {
    super(options)
    const { controller, input } = options
    this.#formatted = new FormattedText({
      element: input,
      editable: () => this.isEditable,
      getText: () => this.getText(),
      getRestingText: () => controller.getInputText(),
      render: () => { this.render() },
    }, this.listeners)
  }

  public override disconnect(): void {
    if (this.isActive) this.#formatted.disconnect()
    super.disconnect()
  }

  protected override shown(): string | null { return this.#formatted.shown }
  protected override rest(): void { this.#formatted.leave() }
}
