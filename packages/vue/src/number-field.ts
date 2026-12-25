import {
  computed,
  defineComponent,
  h,
  inject,
  mergeProps,
  nextTick,
  onBeforeUnmount,
  shallowRef,
  ssrContextKey,
  type PropType,
  type VNodeChild,
} from 'vue'
import type { NumberFieldEvent } from '@sectile/core/number-field'
import {
  connectNumberField,
  createNumberFieldController,
  getNumberFieldInputAttributes,
  type NumberFieldConfiguration,
  type NumberFieldConnection,
  type NumberFieldControlledValues,
  type NumberFieldController,
  type NumberFieldState,
} from '@sectile/dom/number-field'
import { hiddenInputSubmissionCapabilities, useFormControlFlags, useFormSubmissionProps, useNativeInputFormControl } from './form/control.js'
import { keepRules, ownedValue, useCompositeControl } from './internal/composite-control.js'

export interface NumberFieldProps {
  readonly modelValue?: string | null
  readonly defaultValue?: string | null
  readonly policies?: NumberFieldPolicies
  readonly disabled?: boolean
  readonly?: boolean
  /** Also `required` in the policies asks for a value. */
  readonly required?: boolean
  readonly label?: string
}

type NumberFieldPolicies = NonNullable<NumberFieldConfiguration['policies']>

export type NumberFieldEditResult = { readonly status: 'accepted'; readonly value: string | null }
  | { readonly status: 'rejected'; readonly reason: 'unavailable' | 'disabled' | 'readonly' | 'composing' | 'busy' | 'invalid' | 'refused' }
export interface NumberFieldExpose {
  /** The text to edit, or null without an input. A computed value that reads it follows what is typed. */
  getText(): string | null
  commitValue(value: string | null): Promise<NumberFieldEditResult>
  clear(): Promise<NumberFieldEditResult>
  stepBy(delta: string): Promise<NumberFieldEditResult>
}

/** A value that the field gave to its owner. */
interface Proposal { readonly value: string | null }

/** The way from a command to its field. An application can keep a command longer than the field, so the way ends with it. */
interface CommandPort {
  field: {
    readonly controller: NumberFieldController
    current(): NumberFieldConnection | undefined
    getText(): string | null
    takeProposal(): Proposal | undefined
  } | undefined
  editing: boolean
}

function numberCommands(port: CommandPort): NumberFieldExpose {
  const reject = (reason: Extract<NumberFieldEditResult, { status: 'rejected' }>['reason']): NumberFieldEditResult => ({ status: 'rejected', reason })
  const edit = async (event: Extract<NumberFieldEvent, { type: 'set-value' | 'step' }>): Promise<NumberFieldEditResult> => {
    const { field } = port, target = field?.current()
    if (field === undefined || target === undefined) return reject('unavailable')
    const { disabled, readOnly } = field.controller.getInteraction()
    if (disabled) return reject('disabled')
    if (readOnly) return reject('readonly')
    if (target.getSnapshot().state.inputState.composition !== null) return reject('composing')
    if (port.editing) return reject('busy')
    port.editing = true
    try {
      field.takeProposal()
      if (!target.handleEvent(event)) return reject('invalid')
      const { value: wanted } = field.takeProposal() ?? target.getSnapshot().state
      await nextTick()
      // Another connection can have taken the place of the one that got the event.
      if (field.current() === undefined) return reject('unavailable')
      const { value } = field.controller.getSnapshot().state
      return value === wanted ? { status: 'accepted', value } : reject('refused')
    } finally { port.editing = false }
  }
  return {
    getText: () => port.field?.getText() ?? null,
    commitValue: (value) => edit({ type: 'set-value', value }),
    clear: () => edit({ type: 'set-value', value: null }),
    stepBy: (delta) => edit({ type: 'step', delta }),
  }
}

const NumberFieldImplementation = defineComponent({
  name: 'SectileNumberField',
  inheritAttrs: false,
  props: {
    modelValue: { type: String as PropType<string | null>, default: undefined },
    defaultValue: { type: String as PropType<string | null>, default: null },
    policies: { type: Object as PropType<NumberFieldPolicies>, default: undefined },
    disabled: { type: Boolean, default: false },
    readonly: { type: Boolean, default: false },
    required: { type: Boolean, default: false },
    label: { type: String, default: undefined },
  },
  emits: {
    'update:modelValue': (_value: string | null): boolean => true,
  },
  setup(props, { attrs, emit, expose }) {
    const flags = useFormControlFlags(props), input = shallowRef<HTMLInputElement | null>(null)
    const policies = computed<NumberFieldPolicies | undefined>((previous) => keepRules(previous, props.policies))
    let proposal: Proposal | undefined
    const { controller, state, configuration, awaitAnswer, reset, connected } = useCompositeControl<
      NumberFieldState, NumberFieldConfiguration, Pick<NumberFieldControlledValues, 'value'>, NumberFieldController, NumberFieldConnection
    >({
      configuration: computed<NumberFieldConfiguration>(() => ({
        disabled: flags.value.disabled, readOnly: flags.value.readonly,
        required: flags.value.required || policies.value?.required === true,
        ...(policies.value === undefined ? {} : { policies: policies.value }),
        ...(props.label === undefined ? {} : { label: props.label }),
      })),
      values: {
        value: ownedValue<NumberFieldState, NumberFieldConfiguration, string | null>({
          name: ['NumberField', 'modelValue'], initial: props.defaultValue, read: () => props.modelValue,
          tell: (value) => {
            proposal = { value }
            emit('update:modelValue', value)
            awaitAnswer()
          },
        }),
      },
      create: (options) => createNumberFieldController(options),
      connect: (field, element, onUpdate) => connectNumberField({
        controller: field, input: element as HTMLInputElement, onUpdate, message: participation.message,
      }),
    })
    const participation = useNativeInputFormControl(input, {
      prepareSubmission: () => connected.current()?.prepareSubmission(),
      reset: () => {
        connected.current()?.handleEvent('cancel')
        reset()
        // The browser put back the text as it was first rendered, also in the middle of a composition.
        connected.reconnect()
      },
      getValue: () => controller.getSubmittedText(),
    })
    const submission = participation.participating
      ? useFormSubmissionProps({ element: input, capabilities: hiddenInputSubmissionCapabilities }) : undefined

    const port: CommandPort = {
      editing: false,
      field: {
        controller,
        current: connected.current,
        getText: () => input.value === null ? null : state.value.inputState.snapshot.text,
        takeProposal: () => {
          const taken = proposal
          proposal = undefined
          return taken
        },
      },
    }
    expose(numberCommands(port))
    onBeforeUnmount(() => { port.field = undefined })

    const firstText = controller.getInputText(), renderServerValue = inject(ssrContextKey, undefined) !== undefined
    const setInput = (node: unknown): void => {
      input.value = node instanceof HTMLInputElement ? node : null
      connected.setElement(node)
    }
    const attributes = computed(() => {
      const { disabled = false, readOnly = false, required = false } = configuration.value
      return { disabled, readonly: readOnly, required, ...getNumberFieldInputAttributes(controller) }
    })
    return (): VNodeChild => h('input', mergeProps(submission?.value ?? {}, attrs, {
      ref: setInput,
      type: 'text',
      ...attributes.value,
      ...(renderServerValue ? { value: controller.getInputText() } : { defaultValue: firstText }),
      'data-scope': 'number-field',
      'data-part': 'input',
    }, participation.controlProps.value))
  },
})

export const NumberField = NumberFieldImplementation as typeof NumberFieldImplementation & {
  new(): InstanceType<typeof NumberFieldImplementation> & NumberFieldExpose
}
