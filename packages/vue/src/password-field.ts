import {
  computed, defineComponent, h, inject, mergeProps, onBeforeUnmount, onMounted, provide, shallowRef, useId, watch,
  type ComponentPublicInstance, type ComputedRef, type PropType, type SlotsType, type VNodeChild,
} from 'vue'
import {
  connectPasswordField, getPasswordFieldInputAttributes, getPasswordFieldToggleAttributes, holdPasswordFieldFocus,
  type PasswordConcealTrigger, type PasswordFieldConnection, type PasswordFieldRevealDetails,
} from '@sectile/dom/password-field'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { renderNamedPart } from './internal/part-contract.js'
import { useControlledStateInvariant } from './internal/controlled-state.js'
import { useFormControlFlags, useFormFieldDefaults } from './form/control.js'
import { TextField } from './text.js'

export type PasswordFieldAutocomplete = 'current-password' | 'new-password'

export interface PasswordFieldRootProps {
  readonly revealed?: boolean
  readonly defaultRevealed?: boolean
  /** Events that return a revealed field to concealed. Defaults to submit, reset and pagehide. */
  readonly concealOn?: readonly PasswordConcealTrigger[]
  readonly disabled?: boolean
  readonly?: boolean
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}
export interface PasswordFieldRootSlotProps { readonly revealed: boolean; readonly disabled: boolean; readonly: boolean }
/**
 * The attributes of the input part. `name`, `form` and `required` are listed for typing but the component does not
 * declare them as props, so `$props` omits them: they reach the text input as attributes when written, which lets Form
 * tell an authored value from an inherited default.
 */
export interface PasswordFieldInputProps {
  readonly modelValue?: string
  readonly defaultValue?: string
  /** Required: browsers and password managers fill and suggest from it. */
  readonly autocomplete: PasswordFieldAutocomplete
  readonly name?: string
  readonly form?: string
  readonly required?: boolean
  readonly placeholder?: string
}
export interface PasswordFieldToggleProps {
  /** The fixed accessible name; it does not change with the pressed state. */
  readonly label: string
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}
export type PasswordFieldRevealChange = PasswordFieldRevealDetails

interface Context {
  readonly state: ComputedRef<PasswordFieldRootSlotProps>
  /** The id the input gets; undefined inside a Form field, which owns the id its label points to. */
  readonly inputId: string | undefined
  readonly initialRevealed: boolean
  readonly controlsId: ComputedRef<string | undefined>
  register(element: HTMLInputElement | null): void
  toggle(): void
}
const key = Symbol('SectilePasswordFieldRoot')

export const PasswordFieldRoot = defineComponent({
  name: 'SectilePasswordFieldRoot', inheritAttrs: false,
  props: {
    revealed: { type: Boolean, default: undefined }, defaultRevealed: { type: Boolean, default: false },
    concealOn: { type: Array as PropType<readonly PasswordConcealTrigger[]>, default: undefined },
    disabled: { type: Boolean, default: false }, readonly: { type: Boolean, default: false },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false },
  },
  emits: { 'update:revealed': (_revealed: boolean, _details: PasswordFieldRevealChange): boolean => true },
  slots: Object as SlotsType<{ default: (props: PasswordFieldRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, slots }) {
    const flags = useFormControlFlags(props)
    const controlled = useControlledStateInvariant('PasswordFieldRoot', 'revealed', () => props.revealed)
    // A Form field tells an authored `id` from its own by presence on the vnode, so the input takes an id only outside one.
    const generated = useId()
    const inputId = useFormFieldDefaults() === undefined ? generated : undefined
    const element = shallowRef<HTMLInputElement | null>(null)
    const own = shallowRef(props.defaultRevealed)
    const initialRevealed = (controlled ? props.revealed === true : props.defaultRevealed) && !flags.value.disabled
    let connection: PasswordFieldConnection | null = null
    const state = computed<PasswordFieldRootSlotProps>(previous => {
      const next = { revealed: !flags.value.disabled && (controlled ? props.revealed === true : own.value), disabled: flags.value.disabled, readonly: flags.value.readonly }
      return previous !== undefined && previous.revealed === next.revealed && previous.disabled === next.disabled && previous.readonly === next.readonly
        ? previous : Object.freeze(next)
    })
    const connect = (): void => {
      connection?.disconnect()
      connection = null
      if (element.value === null) return
      connection = connectPasswordField({
        input: element.value, disabled: flags.value.disabled,
        ...(props.concealOn === undefined ? {} : { concealOn: props.concealOn }),
        ...(controlled ? { revealed: props.revealed === true } : { defaultRevealed: own.value }),
        onRevealedChange: (revealed, details) => {
          if (!controlled) own.value = revealed
          emit('update:revealed', revealed, details)
        },
      })
    }
    provide<Context>(key, {
      state, inputId, initialRevealed,
      controlsId: computed(() => element.value?.id || inputId),
      register: (node) => { element.value = node; if (node === null) { connection?.disconnect(); connection = null } else connect() },
      toggle: () => { connection?.toggle() },
    })
    watch(() => props.revealed, (revealed) => { if (controlled && revealed !== undefined) connection?.syncControlledValues({ revealed }) })
    // A new `disabled` or `concealOn` keeps the connection, so a composition and the reveal state are never cut.
    watch(() => flags.value.disabled, disabled => connection?.configure({ disabled }))
    watch(() => props.concealOn, concealOn => connection?.configure({ concealOn }))
    onBeforeUnmount(() => {
      connection?.disconnect()
      connection = null
    })
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild,
      'data-scope': 'password-field', 'data-part': 'root',
      'data-revealed': state.value.revealed ? '' : undefined,
      'data-disabled': state.value.disabled ? '' : undefined,
      'data-readonly': state.value.readonly ? '' : undefined,
    }), { default: () => slots['default']?.(state.value) })
  },
})

export const PasswordFieldInput = defineComponent({
  name: 'SectilePasswordFieldInput', inheritAttrs: false,
  props: {
    modelValue: { type: String, default: undefined }, defaultValue: { type: String, default: '' },
    // Required in the type; a JavaScript caller that omits it gets Vue's development warning and `current-password`.
    autocomplete: { type: String as PropType<PasswordFieldAutocomplete>, required: true },
    placeholder: { type: String, default: undefined },
  },
  emits: { 'update:modelValue': (_value: string): boolean => true },
  setup(props, { attrs, emit }) {
    // `name`, `form` and `required` stay attributes so Form can tell authored values from inherited defaults.
    const root = useRoot('PasswordFieldInput')
    const field = shallowRef<ComponentPublicInstance | null>(null)
    // The DOM connection owns `type` after mount; the vnode keeps the server value so a patch never rewrites it.
    const projected = getPasswordFieldInputAttributes({ revealed: root.initialRevealed })
    onMounted(() => { const element = field.value?.$el; root.register(element instanceof HTMLInputElement ? element : null) })
    onBeforeUnmount(() => root.register(null))
    return (): VNodeChild => h(TextField, mergeProps(root.inputId === undefined ? {} : { id: root.inputId }, attrs, projected, {
      ref: field,
      modelValue: props.modelValue,
      defaultValue: props.defaultValue,
      disabled: root.state.value.disabled,
      readonly: root.state.value.readonly,
      placeholder: props.placeholder,
      autocomplete: props.autocomplete ?? 'current-password',
      'onUpdate:modelValue': (value: string | number) => emit('update:modelValue', String(value)),
    }))
  },
})

export const PasswordFieldToggle = defineComponent({
  name: 'SectilePasswordFieldToggle', inheritAttrs: false,
  props: {
    label: { type: String, required: true },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' }, asChild: { type: Boolean, default: false },
  },
  slots: Object as SlotsType<{ default: (props: PasswordFieldRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('PasswordFieldToggle')
    return (): VNodeChild => renderNamedPart(props, mergeProps(attrs, {
      ...getPasswordFieldToggleAttributes({ revealed: root.state.value.revealed, controls: root.controlsId.value }),
      disabled: root.state.value.disabled,
      onMousedown: holdPasswordFieldFocus,
      onClick: root.toggle,
      'data-scope': 'password-field', 'data-part': 'toggle',
      'data-revealed': root.state.value.revealed ? '' : undefined,
    }), slots['default'] === undefined ? undefined : { default: () => slots['default']?.(root.state.value) ?? [] }, () => props.label)
  },
})

export type PasswordFieldRevealedChangeHandler = (revealed: boolean, details: PasswordFieldRevealChange) => void
export type PasswordFieldValueChangeHandler = (value: string) => void

function useRoot(part: string): Context {
  const root = inject<Context>(key)
  if (root === undefined) throw new TypeError(`${part} must be used inside PasswordFieldRoot.`)
  return root
}
