import {
  computed,
  defineComponent,
  h,
  inject,
  mergeProps,
  nextTick,
  provide,
  shallowRef,
  watch,
  type ComputedRef,
  type PropType,
  type SlotsType,
  type VNodeChild,
} from 'vue'
import {
  connectSpinButton,
  createPressRepeat,
  createSpinButtonController,
  getSpinButtonInputAttributes,
  type SpinButtonConfiguration,
  type SpinButtonConnection,
  type SpinButtonControlledValues,
  type SpinButtonController,
  type SpinButtonOptions,
  type SpinButtonState,
  type SpinButtonStepRequestDetails,
} from '@sectile/dom/spin-button'
import type { FormControlMessages } from '@sectile/dom/form/messages'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { useFormControlFlags, useNativeInputFormControl, type FormControlPreparation } from './form/control.js'
import { normalizeDecimalInput, normalizeRangeInput } from './input/decimal-input.js'
import { keepRules, ownedValue, useCompositeControl } from './internal/composite-control.js'

export interface SpinButtonRootProps {
  readonly min: number | string
  readonly max: number | string
  readonly step?: number | string
  readonly pageStep?: number
  readonly modelValue?: number | string
  readonly defaultValue?: number | string
  readonly draft?: string | null
  readonly defaultDraft?: string | null
  readonly policies?: SpinButtonOptions['policies']
  readonly disabled?: boolean
  readonly?: boolean
  readonly label?: string
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}
export interface SpinButtonSlotProps {
  readonly value: string
  readonly draft: string | null
  readonly text: string
  readonly disabled: boolean
  readonly: boolean
}
export interface SpinButtonInputProps {
  readonly name?: string
  readonly form?: string
  readonly required?: boolean
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}
export interface SpinButtonTriggerProps { readonly as?: PrimitiveAs; readonly asChild?: boolean; readonly label?: string }

interface SpinButtonContext {
  readonly state: ComputedRef<SpinButtonSlotProps>
  readonly inputAttributes: ComputedRef<Readonly<Record<string, string | undefined>>>
  readonly setInput: (node: unknown) => void
  readonly prepareSubmission: FormControlPreparation
  readonly reset: () => void
  setMessages(messages: FormControlMessages): void
  step(event: 'increment' | 'decrement'): void
  canStep(event: 'increment' | 'decrement'): boolean
  focusInput(): void
}

const spinButtonKey = Symbol('SectileSpinButtonRoot')
const partProps = {
  label: { type: String, default: undefined },
  as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' },
  asChild: { type: Boolean, default: false },
}

export const SpinButtonRoot = defineComponent({
  name: 'SectileSpinButtonRoot',
  inheritAttrs: false,
  props: {
    min: { type: [Number, String], required: true },
    max: { type: [Number, String], required: true },
    step: { type: [Number, String], default: 1 },
    pageStep: { type: Number, default: undefined },
    modelValue: { type: [Number, String], default: undefined },
    // Without a value the control starts at its lower bound.
    defaultValue: { type: [Number, String], default: undefined },
    draft: { type: String as PropType<string | null>, default: undefined },
    defaultDraft: { type: String as PropType<string | null>, default: null },
    policies: { type: Object as PropType<SpinButtonOptions['policies']>, default: undefined },
    disabled: { type: Boolean, default: false },
    readonly: { type: Boolean, default: false },
    label: { type: String, default: undefined },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' },
    asChild: { type: Boolean, default: false },
  },
  emits: {
    'update:modelValue': (_value: string): boolean => true,
    'update:draft': (_value: string | null): boolean => true,
    /** Before a step from a button or a key; `cancel` takes it over. */
    stepRequest: (_details: SpinButtonStepRequestDetails): boolean => true,
  },
  slots: Object as SlotsType<{ default: (props: SpinButtonSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, slots }) {
    type Policies = NonNullable<SpinButtonConfiguration['policies']>
    const flags = useFormControlFlags(props)
    const policies = computed<Policies | undefined>((previous) => keepRules(previous, {
      ...props.policies, ...(props.pageStep === undefined ? {} : { page: props.pageStep }),
    }))
    let messages: FormControlMessages | undefined
    const { controller, state: held, configuration, reset, connected } = useCompositeControl<
      SpinButtonState, SpinButtonConfiguration, SpinButtonControlledValues, SpinButtonController, SpinButtonConnection
    >({
      configuration: computed<SpinButtonConfiguration>(() => ({
        ...normalizeRangeInput(props), disabled: flags.value.disabled, readOnly: flags.value.readonly,
        ...(policies.value === undefined ? {} : { policies: policies.value }),
        ...(props.label === undefined ? {} : { label: props.label }),
      })),
      values: {
        value: ownedValue<SpinButtonState, SpinButtonConfiguration, string>({
          name: ['SpinButtonRoot', 'modelValue'], initial: normalizeDecimalInput(props.defaultValue ?? props.min),
          read: () => props.modelValue === undefined ? undefined : normalizeDecimalInput(props.modelValue),
          tell: (value) => { emit('update:modelValue', value) },
        }),
        draft: ownedValue<SpinButtonState, SpinButtonConfiguration, string | null>({
          name: ['SpinButtonRoot', 'draft'], initial: props.defaultDraft, read: () => props.draft,
          tell: (draft) => { emit('update:draft', draft) },
        }),
      },
      create: (options) => createSpinButtonController(options),
      connect: (spin, input, onUpdate) => {
        if (!(input instanceof HTMLInputElement)) throw new TypeError('SpinButtonInput must render an input element.')
        return connectSpinButton({
          controller: spin, input, onUpdate, message: (issue, details) => messages?.(issue, details) ?? '',
          onStepRequest: (details) => { emit('stepRequest', details) },
        })
      },
    })
    const state = computed<SpinButtonSlotProps>(() => {
      const { value, draft } = held.value, { disabled = false, readOnly = false } = configuration.value
      return Object.freeze({ value, draft, text: draft ?? value, disabled, readonly: readOnly })
    })
    provide<SpinButtonContext>(spinButtonKey, {
      state, setInput: connected.setElement,
      inputAttributes: computed(() => {
        void held.value; void configuration.value
        return getSpinButtonInputAttributes(controller)
      }),
      setMessages: (next) => { messages = next },
      prepareSubmission: () => connected.current()?.prepareSubmission(),
      reset: () => {
        reset()
        // The browser put back the text as it was first rendered.
        connected.current()?.refresh()
      },
      step: (event) => { connected.current()?.handleEvent(event) },
      canStep: (event) => {
        void held.value; void configuration.value
        return controller.canStep(event)
      },
      focusInput: () => { connected.handle.focus({ preventScroll: true }) },
    })
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as,
      asChild: props.asChild,
      'data-scope': 'spin-button',
      'data-part': 'root',
      'data-disabled': state.value.disabled ? '' : undefined,
      'data-readonly': state.value.readonly ? '' : undefined,
    }), { default: () => slots['default']?.(state.value) })
  },
})

export type SpinButtonValueChangeHandler = (value: string) => void
export type SpinButtonDraftChangeHandler = (value: string | null) => void
export type { SpinButtonStep, SpinButtonStepRequestDetails, SpinButtonStepRequestHandler } from '@sectile/dom/spin-button'

export const SpinButtonInput = defineComponent({
  name: 'SectileSpinButtonInput',
  inheritAttrs: false,
  props: {
    name: { type: String, default: undefined },
    form: { type: String, default: undefined },
    required: { type: Boolean, default: false },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'input' },
    asChild: { type: Boolean, default: false },
  },
  slots: Object as SlotsType<{ default: (props: SpinButtonSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useSpinButton('SpinButtonInput')
    const input = shallowRef<HTMLInputElement | null>(null)
    const participation = useNativeInputFormControl(input, { reset: root.reset, prepareSubmission: root.prepareSubmission })
    root.setMessages(participation.message)
    const renderServerValue = typeof window === 'undefined'
    const elementRef = (element: unknown): void => {
      input.value = element instanceof HTMLInputElement ? element : null
      root.setInput(element)
    }
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as,
      asChild: props.asChild,
      elementRef,
      type: 'text',
      name: props.name,
      form: props.form,
      required: props.required,
      inputmode: 'decimal',
      ...(renderServerValue ? { value: root.state.value.text } : {}),
      ...(root.state.value.disabled ? { disabled: true } : {}),
      readonly: root.state.value.readonly,
      ...root.inputAttributes.value,
      'data-scope': 'spin-button',
      'data-part': 'input',
    }, participation.controlProps.value), { default: () => slots['default']?.(root.state.value) })
  },
})

export const SpinButtonIncrement = createTrigger('Increment', 'increment')
export const SpinButtonDecrement = createTrigger('Decrement', 'decrement')

function createTrigger(name: string, event: 'increment' | 'decrement') {
  return defineComponent({
    name: `SectileSpinButton${name}`,
    inheritAttrs: false,
    props: partProps,
    slots: Object as SlotsType<{ default: (props: SpinButtonSlotProps) => VNodeChild }>,
    setup(props, { attrs, slots }) {
      const root = useSpinButton(`SpinButton${name}`)
      const element = shallowRef<HTMLElement | null>(null)
      const available = (): boolean => !root.state.value.disabled && !root.state.value.readonly && root.canStep(event)
      const step = (control: HTMLButtonElement | null): void => {
        const focused = control?.ownerDocument.activeElement === control
        root.step(event)
        // The step that reaches the bound disables this control, so focus moves to the value it changed.
        // A controlled value settles after the owner renders, so the check waits for the render.
        if (!control || !focused) return
        void nextTick(() => {
          const active = control.ownerDocument.activeElement
          if (control.disabled && (active === control || active === control.ownerDocument.body)) root.focusInput()
        })
      }
      watch(element, (button, _previous, onCleanup) => {
        if (button === null) return
        const repeat = createPressRepeat({
          button,
          onRepeat: () => {
            if (!available()) return false
            step(button as HTMLButtonElement)
            return true
          },
        })
        onCleanup(() => repeat.disconnect())
      }, { flush: 'post' })
      return (): VNodeChild => h(Primitive, mergeProps(attrs, {
        as: props.as,
        asChild: props.asChild,
        elementRef: (node: unknown) => { element.value = node instanceof HTMLElement ? node : null },
        type: props.as === 'button' ? 'button' : undefined,
        ...(available() ? {} : { disabled: true }),
        'aria-label': props.label ?? attrs['aria-label'] ?? name,
        'data-scope': 'spin-button',
        'data-part': event,
        onClick: (click: MouseEvent) => {
          if (!click.defaultPrevented) step(click.currentTarget as HTMLButtonElement | null)
        },
      }), { default: () => slots['default']?.(root.state.value) })
    },
  })
}

function useSpinButton(part: string): SpinButtonContext {
  const context = inject<SpinButtonContext>(spinButtonKey)
  if (context === undefined) throw new TypeError(`${part} must be used inside SpinButtonRoot.`)
  return context
}
