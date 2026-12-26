/** What the inputs of pickers of days, months and years show: the text of a field that a person types in, or only the value. */
import {
  connectDateField, formatDateValue, getDateFieldInputAttributes, type DateFieldController, type DateRange, type DateValue,
} from '@sectile/dom/temporal/date-field'
import { connectDateRangeField, getDateRangeFieldInputAttributes, type DateRangeFieldController } from '@sectile/dom/temporal/date-range-field'
import type { TextEditingState } from '@sectile/core/text'
import type { RevisionSnapshot } from '@sectile/core/revision'
import type { PickerField, PickerInputConnection, PickerInputOptions, PickerRangeInputs } from '../temporal.capability.js'

interface FieldController {
  getSnapshot(): RevisionSnapshot<{ readonly inputState: TextEditingState }>
  getSubmittedText(): string
}

/** An input with the text of a field of the picker. `connect` and `getAttributes` are those of a field of its own. */
export function typedField<Controller extends FieldController>(
  field: () => Controller,
  connect: (options: PickerInputOptions & { readonly controller: Controller }) => PickerInputConnection,
  getAttributes: (controller: Controller) => ReturnType<PickerField['getAttributes']>,
): () => PickerField {
  return () => {
    const controller = field()
    return {
      editable: true,
      text: () => controller.getSnapshot().state.inputState.snapshot.text,
      getSubmittedText: () => controller.getSubmittedText(),
      getAttributes: () => getAttributes(controller),
      connect: (options) => connect({ ...options, controller }),
    }
  }
}

export const typedDate = (field: () => DateFieldController): () => PickerField => typedField(field, connectDateField, getDateFieldInputAttributes)

export function typedDateInput({ fields }: { readonly fields: { readonly date: DateFieldController } }) {
  return { input: typedDate(() => fields.date) }
}

interface RangePicker { readonly fields: { readonly range: DateRangeFieldController } }

export function typedRangeInputs({ fields }: RangePicker) {
  const end = (endpoint: 'start' | 'end') => (): PickerField => {
    const { range } = fields
    return {
      editable: true,
      text: () => range.getSnapshot().state[endpoint].inputState.snapshot.text,
      getSubmittedText: () => range.getSubmittedText(endpoint),
      getAttributes: () => getDateRangeFieldInputAttributes(range, endpoint),
    }
  }
  return { 'start-input': end('start'), 'end-input': end('end') }
}

export function connectRangeInputs({ fields }: RangePicker, inputs: PickerRangeInputs): PickerInputConnection {
  return connectDateRangeField({ controller: fields.range, ...inputs })
}

interface Calendar<Value> { getSnapshot(): RevisionSnapshot<{ readonly value: Value | null }> }

const shown = (text: () => string): PickerField => ({ editable: false, text, getSubmittedText: text, getAttributes: () => ({}) })

/** The input of a calendar in the page, whose value a form reads. */
export function shownDateInput({ getSnapshot }: Calendar<DateValue>) {
  return { input: () => shown(() => {
    const { value } = getSnapshot().state
    return value === null ? '' : formatDateValue(value)
  }) }
}

export function shownRangeInputs({ getSnapshot }: Calendar<DateRange>) {
  const end = (endpoint: 'start' | 'end') => () => shown(() => {
    const { value } = getSnapshot().state
    return value === null ? '' : formatDateValue(value[endpoint])
  })
  return { 'start-input': end('start'), 'end-input': end('end') }
}
