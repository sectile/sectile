import {
  computed,
  defineComponent,
  h,
  inject,
  mergeProps,
  provide,
  shallowRef,
  ssrContextKey,
  watch,
  type ComputedRef,
  type PropType,
  type SlotsType,
  type VNodeChild,
} from 'vue'
import { createQuantityFieldState, getQuantityFieldDisplayUnits } from '@sectile/core/quantity-field'
import type { FormControlMessages } from '@sectile/dom/form/messages'
import {
  connectQuantityField,
  createQuantityFieldController,
  getQuantityFieldInputAttributes,
  getQuantityFieldUnitSelectAttributes,
  type QuantityFieldConfiguration,
  type QuantityFieldConnection,
  type QuantityFieldControlledValues,
  type QuantityFieldController,
  type QuantityFieldPolicies,
  type QuantityFieldState,
  type QuantityFieldValueChangeDetails,
  type QuantityValue,
} from '@sectile/dom/quantity-field'
import { useFormControlFlags, useNativeInputFormControl, type FormControlPreparation } from './form/control.js'
import { keepRules, ownedValue, useCompositeControl } from './internal/composite-control.js'
import { Primitive, type PrimitiveAs } from './primitive.js'

export {
  createStandardQuantityPolicies,
  type StandardQuantityUnitSystem,
} from '@sectile/dom/quantity-field'

export interface QuantityFieldRootProps {
  readonly policies: QuantityFieldPolicies
  readonly modelValue?: QuantityValue | null
  readonly defaultValue?: QuantityValue | null
  readonly displayUnit?: string
  /** Defaults to the unit of the unit system, or to the canonical one. */
  readonly defaultDisplayUnit?: string
  readonly disabled?: boolean
  readonly?: boolean
  readonly label?: string
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}
export interface QuantityFieldRootSlotProps {
  /** The amount in the canonical unit. */
  readonly value: QuantityValue | null
  readonly text: string
  readonly displayUnit: string
  readonly invalid: boolean
  readonly disabled: boolean
  readonly: boolean
  /** Shows the amount in another unit, for a list of units that is no `QuantityFieldUnitSelect`. */
  setDisplayUnit(unit: string): void
}
export interface QuantityFieldInputProps {
  readonly name?: string
  readonly form?: string
  readonly required?: boolean
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}
export interface QuantityFieldPartProps { readonly as?: PrimitiveAs; readonly asChild?: boolean }

interface QuantityFieldContext {
  readonly state: ComputedRef<QuantityFieldRootSlotProps>
  readonly displayUnit: ComputedRef<string>
  /** Whether the rules ask for an amount. */
  readonly required: ComputedRef<boolean>
  readonly units: ComputedRef<readonly { readonly id: string; readonly symbol: string }[]>
  readonly inputAttributes: ComputedRef<Readonly<Record<string, string | undefined>>>
  readonly unitAttributes: ComputedRef<Readonly<Record<string, string | undefined>>>
  readonly setInput: (node: unknown) => void
  readonly setUnitSelect: (node: unknown) => void
  readonly prepareSubmission: FormControlPreparation
  setMessages(messages: FormControlMessages): void
  reset(): void
  getInputText(): string
  getSubmittedText(): string
}

const quantityFieldKey = Symbol('SectileQuantityFieldRoot')
const partProps = {
  as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'span' },
  asChild: { type: Boolean, default: false },
}

export const QuantityFieldRoot = defineComponent({
  name: 'SectileQuantityFieldRoot',
  inheritAttrs: false,
  props: {
    policies: { type: Object as PropType<QuantityFieldPolicies>, required: true },
    modelValue: { type: Object as PropType<QuantityValue | null>, default: undefined },
    defaultValue: { type: Object as PropType<QuantityValue | null>, default: null },
    displayUnit: { type: String, default: undefined },
    defaultDisplayUnit: { type: String, default: undefined },
    disabled: { type: Boolean, default: false },
    readonly: { type: Boolean, default: false },
    label: { type: String, default: undefined },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' },
    asChild: { type: Boolean, default: false },
  },
  emits: {
    'update:modelValue': (_value: QuantityValue | null): boolean => true,
    'update:displayUnit': (_value: string): boolean => true,
    commit: (_details: { value: QuantityValue | null; expression: string; displayUnit: string }): boolean => true,
  },
  slots: Object as SlotsType<{ default: (props: QuantityFieldRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, slots }) {
    type Values = Pick<QuantityFieldControlledValues, 'quantity' | 'displayUnit'>
    const flags = useFormControlFlags(props), invalid = shallowRef(false)
    const policies = computed<QuantityFieldPolicies>((previous) => keepRules(previous, props.policies) as QuantityFieldPolicies)
    const { defaultDisplayUnit } = props
    const displayUnit = ownedValue<QuantityFieldState, QuantityFieldConfiguration, string>({
      name: ['QuantityFieldRoot', 'displayUnit'], initial: '', read: () => props.displayUnit,
      tell: (unit) => {
        emit('update:displayUnit', unit)
        awaitAnswer()
      },
    })
    const select = shallowRef<HTMLSelectElement>()
    let messages: FormControlMessages | undefined, connectedSelect: HTMLSelectElement | undefined
    const { controller, state: held, configuration, awaitAnswer, reset, connected } = useCompositeControl<
      QuantityFieldState, QuantityFieldConfiguration, Values, QuantityFieldController, QuantityFieldConnection
    >({
      configuration: computed<QuantityFieldConfiguration>(() => ({
        policies: policies.value, disabled: flags.value.disabled, readOnly: flags.value.readonly,
        ...(props.label === undefined ? {} : { label: props.label }),
      })),
      values: {
        quantity: ownedValue<QuantityFieldState, QuantityFieldConfiguration, QuantityValue | null>({
          name: ['QuantityFieldRoot', 'modelValue'], initial: props.defaultValue, read: () => props.modelValue,
          tell: (value, change) => {
            emit('update:modelValue', value)
            emit('commit', change as QuantityFieldValueChangeDetails)
            awaitAnswer()
          },
        }),
        displayUnit: {
          ...displayUnit,
          // The unit system that is in place names the first unit, also when a form goes back to its start.
          take: ({ next, state: present }) => props.displayUnit
            ?? (present === null ? defaultDisplayUnit ?? createQuantityFieldState(next.policies).displayUnit : undefined),
        },
      },
      create: (options) => createQuantityFieldController(options),
      connect: (field, input, onUpdate) => {
        if (!(input instanceof HTMLInputElement)) throw new TypeError('QuantityFieldInput must render an input element.')
        connectedSelect = select.value
        const readValidity = (): void => { invalid.value = input.getAttribute('aria-invalid') === 'true' }
        const connection = connectQuantityField({
          controller: field, input, manageUnitOptions: false, message: (issue, details) => messages?.(issue, details) ?? '',
          ...(connectedSelect === undefined ? {} : { unitSelect: connectedSelect }),
          onUpdate: () => {
            onUpdate()
            readValidity()
          },
        })
        readValidity()
        return connection
      },
    })
    // The select of the unit can come and go while the amount stays.
    watch(select, (element) => { if (element !== connectedSelect) connected.reconnect() }, { flush: 'post' })

    const setDisplayUnit = (unit: string): void => { (connected.current() ?? controller).handleEvent({ type: 'set-display-unit', unit }) }
    const state = computed<QuantityFieldRootSlotProps>(() => {
      const { quantity, displayUnit: unit, inputState } = held.value, { disabled = false, readOnly = false } = configuration.value
      return Object.freeze({
        value: quantity, text: inputState.snapshot.text, displayUnit: unit, invalid: invalid.value, disabled, readonly: readOnly, setDisplayUnit,
      })
    })
    const shownUnit = computed(() => held.value.displayUnit)
    provide<QuantityFieldContext>(quantityFieldKey, {
      state, displayUnit: shownUnit, setInput: connected.setElement,
      required: computed(() => configuration.value.policies.required === true),
      units: computed(() => {
        const { policies: rules } = configuration.value
        return getQuantityFieldDisplayUnits(rules, shownUnit.value).flatMap((id) => {
          const unit = rules.registry.get(id)
          return unit === null ? [] : [{ id: unit.id, symbol: unit.symbol }]
        })
      }),
      inputAttributes: computed(() => {
        void configuration.value
        return getQuantityFieldInputAttributes(controller)
      }),
      unitAttributes: computed(() => {
        const { disabled = false, label } = configuration.value
        return getQuantityFieldUnitSelectAttributes({ disabled, ...(label === undefined ? {} : { label }) })
      }),
      setUnitSelect: (node) => { select.value = node instanceof HTMLSelectElement ? node : undefined },
      setMessages: (next) => { messages = next },
      prepareSubmission: () => connected.current()?.prepareSubmission(),
      reset: () => {
        connected.current()?.handleEvent('cancel')
        reset()
        // The browser put back the text as it was first rendered, also in the middle of a composition.
        connected.reconnect()
      },
      getInputText: () => controller.getInputText(),
      getSubmittedText: () => controller.getSubmittedText(),
    })
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as,
      asChild: props.asChild,
      'data-scope': 'quantity-field',
      'data-part': 'root',
      'data-invalid': invalid.value ? '' : undefined,
      'data-disabled': configuration.value.disabled === true ? '' : undefined,
      'data-readonly': configuration.value.readOnly === true ? '' : undefined,
    }), { default: () => slots['default']?.(state.value) })
  },
})

export type QuantityFieldValueChangeHandler = (value: QuantityValue | null) => void
export type QuantityFieldDisplayUnitChangeHandler = (value: string) => void
export type QuantityFieldCommitHandler = (details: { value: QuantityValue | null; expression: string; displayUnit: string }) => void

export const QuantityFieldInput = defineComponent({
  name: 'SectileQuantityFieldInput',
  inheritAttrs: false,
  props: {
    name: { type: String, default: undefined },
    form: { type: String, default: undefined },
    required: { type: Boolean, default: false },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'input' },
    asChild: { type: Boolean, default: false },
  },
  setup(props, { attrs }) {
    const root = useQuantityField('QuantityFieldInput')
    const renderServerValue = inject(ssrContextKey, undefined) !== undefined
    const input = shallowRef<HTMLInputElement | null>(null)
    const participation = useNativeInputFormControl(input, {
      reset: root.reset, prepareSubmission: root.prepareSubmission, getValue: root.getSubmittedText,
    })
    root.setMessages(participation.message)
    const elementRef = (node: unknown): void => {
      input.value = node instanceof HTMLInputElement ? node : null
      root.setInput(node)
    }
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as,
      asChild: props.asChild,
      elementRef,
      type: 'text',
      name: props.name,
      form: props.form,
      required: props.required || root.required.value,
      ...(renderServerValue ? { value: root.getInputText() } : {}),
      'aria-invalid': root.state.value.invalid ? 'true' : undefined,
      disabled: root.state.value.disabled,
      readonly: root.state.value.readonly,
      ...root.inputAttributes.value,
      'data-scope': 'quantity-field',
      'data-part': 'input',
    }, participation.controlProps.value))
  },
})

export const QuantityFieldUnitSelect = defineComponent({
  name: 'SectileQuantityFieldUnitSelect',
  inheritAttrs: false,
  props: {
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'select' },
    asChild: { type: Boolean, default: false },
  },
  setup(props, { attrs }) {
    const root = useQuantityField('QuantityFieldUnitSelect')
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as,
      asChild: props.asChild,
      elementRef: root.setUnitSelect,
      ...(root.unitAttributes.value['aria-disabled'] === undefined ? {} : { disabled: true }),
      ...root.unitAttributes.value,
      'data-scope': 'quantity-field',
      'data-part': 'unit-select',
    }), {
      default: () => root.units.value.map(({ id, symbol }) =>
        h('option', { key: id, value: id, selected: id === root.displayUnit.value }, symbol)),
    })
  },
})

export const QuantityFieldValue = defineComponent({
  name: 'SectileQuantityFieldValue',
  inheritAttrs: false,
  props: partProps,
  slots: Object as SlotsType<{ default: (props: QuantityFieldRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useQuantityField('QuantityFieldValue')
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, 'data-scope': 'quantity-field', 'data-part': 'value',
    }), { default: () => slots['default']?.(root.state.value) })
  },
})

function useQuantityField(part: string): QuantityFieldContext {
  const context = inject<QuantityFieldContext>(quantityFieldKey)
  if (context === undefined) throw new TypeError(`${part} must be used inside QuantityFieldRoot.`)
  return context
}
