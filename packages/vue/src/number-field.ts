import { computed, nextTick, onBeforeUnmount, type PropType } from 'vue'
import {
  createNumberField,
  type NumberFieldConnection,
  type NumberFieldOptions,
} from '@sectile/dom/number-field'
import { remapTextState } from '@sectile/dom/text'
import { createNativeFieldComponent, type NativeFieldCommandHost, type NativeFieldPresentation } from './input/native-field.js'

export interface NumberFieldProps {
  readonly modelValue?: string | null
  readonly defaultValue?: string | null
  readonly policies?: NumberFieldOptions['policies']
  readonly disabled?: boolean
  readonly?: boolean
  readonly required?: boolean
  readonly label?: string
  readonly native?: boolean
}

type NumberFieldPolicies = NonNullable<NumberFieldOptions['policies']>

export type NumberFieldEditResult = { readonly status: 'accepted'; readonly value: string | null }
  | { readonly status: 'rejected'; readonly reason: 'unavailable' | 'disabled' | 'readonly' | 'composing' | 'busy' | 'invalid' | 'refused' }
export interface NumberFieldExpose {
  getText(): string | null
  commitValue(value: string | null): Promise<NumberFieldEditResult>
  clear(): Promise<NumberFieldEditResult>
  stepBy(delta: string): Promise<NumberFieldEditResult>
}
interface CommandPort { host: NativeFieldCommandHost<string> | undefined; editing: boolean }
function numberCommands(port: CommandPort): NumberFieldExpose {
  const reject = (reason: Extract<NumberFieldEditResult, { status: 'rejected' }>['reason']): NumberFieldEditResult => ({ status: 'rejected', reason })
  const command = async (apply: (target: NumberFieldConnection) => boolean): Promise<NumberFieldEditResult> => {
    const host = port.host, target = host?.connection as NumberFieldConnection | undefined
    if (!host?.mounted || !target) return reject('unavailable')
    if (host.disabled) return reject('disabled')
    if (host.readOnly) return reject('readonly')
    if (host.composing) return reject('composing')
    if (port.editing) return reject('busy')
    port.editing = true
    try {
      if (!apply(target)) return reject('invalid')
      const proposal = target.getText(); await nextTick()
      // New policies in the update of the owner give the field another connection, which holds the answer as well.
      const settled = host.connection as NumberFieldConnection | undefined
      if (port.host !== host || !host.mounted || settled === undefined) return reject('unavailable')
      settled.handleEvent('cancel')
      return settled.getText() === proposal ? { status: 'accepted', value: settled.getValue() } : reject('refused')
    } finally { port.editing = false }
  }
  return { getText: () => port.host?.connection?.getText() ?? null,
    commitValue: value => command(target => target.handleEvent({ type: 'set-value', value })),
    clear: () => command(target => target.handleEvent({ type: 'set-value', value: null })),
    stepBy: delta => command(target => target.handleEvent({ type: 'step', delta })) }
}
type NumberFieldFormat = NonNullable<NumberFieldPolicies['format']>
/** A draft keeps the format it was typed in, so the presentation decides on the format and not the current policies. */
function numberPresentation(format?: NumberFieldFormat): NativeFieldPresentation<string, NumberFieldPolicies, NumberFieldFormat> {
  const formatValue = (value: string): string => format?.edit(value) ?? value
  return {
    ...(format === undefined ? {} : { format, displayValue: (value: string) => format.format(value) }),
    formatValue,
    submitText: (text) => format?.read(text) ?? text,
    create: ({ onValueChange, policies: { format: _requested, ...policies } = {}, ...options }) => createNumberField({
      ...options,
      policies: format === undefined ? policies : { ...policies, format },
      onValueChange: ({ value }) => onValueChange(value),
    }),
    rebase: (value, inputState) => remapTextState(inputState, value === null ? '' : formatValue(value)),
  }
}
const NumberFieldImplementation = createNativeFieldComponent<string, NumberFieldPolicies, NumberFieldFormat>({
  ...numberPresentation(),
  name: 'SectileNumberField',
  scope: 'number-field',
  inputMode: 'decimal',
  valueType: String as unknown as PropType<string | null>,
  exposeValueCommands(host, expose) {
    const port: CommandPort = { host, editing: false }; expose(numberCommands(port)); onBeforeUnmount(() => { port.host = undefined })
  },
  commitValue: (connection, value) => (connection as NumberFieldConnection).handleEvent({ type: 'set-value', value }),
  usePresentation(props) {
    // Other policies can change without another format.
    const format = computed(() => props.policies?.format)
    return computed(() => format.value === undefined ? undefined : numberPresentation(format.value))
  },
})
export const NumberField = NumberFieldImplementation as typeof NumberFieldImplementation & {
  new(): InstanceType<typeof NumberFieldImplementation> & NumberFieldExpose
}
