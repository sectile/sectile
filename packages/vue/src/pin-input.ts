import {
  computed, defineComponent, h, inject, mergeProps, onBeforeUpdate, provide, shallowRef, ssrContextKey,
  type ComputedRef, type PropType, type ShallowRef, type SlotsType, type VNodeChild,
} from 'vue'
import {
  connectPinInput,
  createPinInputController,
  getPinInputInputAttributes,
  getPinInputRootAttributes,
  type PinInputConfiguration,
  type PinInputConnection,
  type PinInputControlledValues,
  type PinInputController,
  type PinInputPolicies,
  type PinInputState,
} from '@sectile/dom/pin-input'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { visuallyHiddenInputStyle } from './input/native-input.js'
import {
  hiddenValueSubmissionCapabilities,
  provideFormControlOwner,
  useCompositeFormControl,
  useFormSubmissionProps,
  useFormControlFlags,
} from './form/control.js'
import { keepRules, ownedValue, useCompositeControl } from './internal/composite-control.js'
import { useItemElement, type ElementRegistry } from './internal/element-connection.js'
import { renderNamedPart } from './internal/part-contract.js'
import { withSubmission } from './internal/template-scope.js'

export interface PinInputRootProps {
  readonly length?: number
  readonly modelValue?: string
  readonly defaultValue?: string
  readonly mask?: boolean
  readonly otp?: boolean
  readonly disabled?: boolean
  readonly?: boolean
  readonly label?: string
  readonly name?: string
  readonly form?: string
  readonly required?: boolean
  readonly policies?: PinInputPolicies
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}
export interface PinInputRootSlotProps { readonly value: string; readonly complete: boolean; readonly disabled: boolean; readonly: boolean }
export interface PinInputInputProps { readonly index: number; readonly as?: PrimitiveAs; readonly asChild?: boolean }
export interface PinInputInputSlotProps extends PinInputRootSlotProps { readonly index: number; readonly character: string }

interface Context {
  readonly state: ComputedRef<PinInputRootSlotProps>
  readonly characters: ComputedRef<readonly string[]>
  readonly mask: ComputedRef<boolean>
  readonly otp: ComputedRef<boolean>
  readonly label: ComputedRef<string>
  readonly cells: ElementRegistry
  /** What the root says of the code. A person is in a cell, where the state of the group is not told again. */
  readonly invalid: Readonly<ShallowRef<unknown>>
  attributesFor(index: number): Readonly<Record<string, string | number | undefined>>
}
const key = Symbol('SectilePinInputRoot')
const CURRENT_CELL = '[data-scope="pin-input"][data-part="input"][tabindex="0"]'

export const PinInputRoot = /* @__PURE__ */ defineComponent({
  __sectileFormLabelMode: 'labelledby',
  name: 'SectilePinInputRoot', inheritAttrs: false,
  props: {
    length: { type: Number, default: 6 }, modelValue: { type: String, default: undefined },
    defaultValue: { type: String, default: '' }, mask: { type: Boolean, default: false },
    otp: { type: Boolean, default: false }, disabled: { type: Boolean, default: false },
    readonly: { type: Boolean, default: false }, label: { type: String, default: 'PIN' },
    name: { type: String, default: undefined }, form: { type: String, default: undefined }, required: { type: Boolean, default: false },
    policies: { type: Object as PropType<PinInputPolicies>, default: undefined },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false },
  },
  emits: { 'update:modelValue': (_value: string): boolean => true, complete: (_value: string): boolean => true },
  slots: Object as SlotsType<{ default: (props: PinInputRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, slots }) {
    const flags = useFormControlFlags(props), hiddenInput = shallowRef<HTMLInputElement | null>(null)
    const policies = computed<PinInputPolicies | undefined>((previous) => keepRules(previous, props.policies))
    const { controller, state: held, configuration, awaitAnswer, reset, connected } = useCompositeControl<
      PinInputState, PinInputConfiguration, PinInputControlledValues, PinInputController, PinInputConnection
    >({
      configuration: computed<PinInputConfiguration>(() => ({
        length: props.length, label: props.label, disabled: flags.value.disabled, readOnly: flags.value.readonly,
        ...(policies.value === undefined ? {} : { policies: policies.value }),
      })),
      values: {
        value: ownedValue<PinInputState, PinInputConfiguration, string>({
          name: ['PinInputRoot', 'modelValue'], initial: props.defaultValue, read: () => props.modelValue,
          tell: (value) => {
            emit('update:modelValue', value)
            awaitAnswer()
          },
        }),
      },
      create: (options) => createPinInputController({ ...options, onComplete: (value) => { emit('complete', value) } }),
      connect: (pin, root) => connectPinInput({ controller: pin, root }),
    })
    const state = computed<PinInputRootSlotProps>(() => {
      const { values } = held.value, { disabled = false, readOnly = false } = configuration.value
      return Object.freeze({ value: values.join(''), complete: values.at(-1) !== '', disabled, readonly: readOnly })
    })
    const submissionProps = useFormSubmissionProps({ element: hiddenInput, capabilities: hiddenValueSubmissionCapabilities }, props)
    const participation = useCompositeFormControl({
      root: connected.element,
      focusTarget: () => connected.element.value?.querySelector<HTMLElement>(CURRENT_CELL) ?? null,
      submissions: [{ element: hiddenInput, capabilities: hiddenValueSubmissionCapabilities }],
      reset: () => {
        reset()
        // The browser put back the texts as they were first rendered.
        connected.current()?.refresh()
      },
    })
    provideFormControlOwner()
    const authoredInvalid = shallowRef(attrs['aria-invalid'])
    onBeforeUpdate(() => { authoredInvalid.value = attrs['aria-invalid'] })
    provide<Context>(key, {
      invalid: computed(() => participation.controlProps.value['aria-invalid'] ?? authoredInvalid.value),
      state, characters: computed(() => held.value.values),
      mask: computed(() => props.mask), otp: computed(() => props.otp), label: computed(() => props.label),
      cells: connected.registry((connection, element, index) => {
        if (element instanceof HTMLInputElement) connection.setInputAttributes(element, Number(index))
      }, (connection, element, index) => { connection.releaseInput(element as HTMLInputElement, Number(index)) }),
      attributesFor: (index) => {
        void held.value
        return getPinInputInputAttributes(controller, index)
      },
    })
    return (): VNodeChild => {
      void configuration.value
      const visual = h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, elementRef: connected.setElement,
        ...getPinInputRootAttributes(controller),
        'data-scope': 'pin-input', 'data-part': 'root',
        'data-complete': state.value.complete ? '' : undefined,
      }, participation.controlProps.value), { default: () => slots['default']?.(state.value) })
      if (!participation.participating && props.name === undefined && props.form === undefined) return visual
      return withSubmission(visual, h('input', {
        ref: (element: unknown) => { hiddenInput.value = element instanceof HTMLInputElement ? element : null },
        type: 'hidden', ...submissionProps.value, value: state.value.value,
        style: visuallyHiddenInputStyle,
      }))
    }
  },
})

export type PinInputValueChangeHandler = (value: string) => void
export type PinInputCompleteHandler = (value: string) => void

export const PinInputInput = /* @__PURE__ */ defineComponent({
  name: 'SectilePinInputInput', inheritAttrs: false,
  props: {
    index: { type: Number, required: true },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'input' }, asChild: { type: Boolean, default: false },
  },
  slots: Object as SlotsType<{ default: (props: PinInputInputSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('PinInputInput'), elementRef = useItemElement(() => String(props.index), root.cells)
    // In a browser the text of a cell belongs to the connection, which also knows what is being typed.
    const renderServerValue = inject(ssrContextKey, undefined) !== undefined
    const slot = computed<PinInputInputSlotProps>(() => ({
      ...root.state.value, index: props.index, character: root.characters.value[props.index] ?? '',
    }))
    return (): VNodeChild => {
      const { index } = props, { length } = root.characters.value
      return renderNamedPart(props, mergeProps(attrs, {
        elementRef,
        // An application names another keyboard for a code that has letters.
        inputmode: attrs['inputmode'] ?? 'numeric',
        type: root.mask.value ? 'password' : 'text',
        autocomplete: root.otp.value && index === 0 ? 'one-time-code' : undefined,
        ...(renderServerValue ? { value: slot.value.character } : {}),
        disabled: root.state.value.disabled || index >= length, readonly: root.state.value.readonly,
        ...root.attributesFor(index), 'aria-invalid': root.invalid.value,
        'data-scope': 'pin-input', 'data-part': 'input', 'data-index': index,
      }), slots['default'] === undefined
        ? undefined
        : { default: () => slots['default']?.(slot.value) ?? [] },
      () => `${root.label.value} digit ${index + 1} of ${length}`)
    }
  },
})

function useRoot(part: string): Context {
  const root = inject<Context>(key)
  if (root === undefined) throw new TypeError(`${part} must be used inside PinInputRoot.`)
  return root
}
