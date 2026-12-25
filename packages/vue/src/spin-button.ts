import {
  computed,
  defineComponent,
  h,
  inject,
  mergeProps,
  nextTick,
  onBeforeUnmount,
  onMounted,
  provide,
  shallowRef,
  watch,
  type ComputedRef,
  type PropType,
  type ShallowRef,
  type SlotsType,
  type VNodeChild,
} from 'vue'
import { getSpinButtonStepStart } from '@sectile/core/spin-button'
import {
  createPressRepeat,
  createSpinButton,
  getSpinButtonInputAttributes,
  type SpinButtonConnection,
  type SpinButtonOptions,
  type SpinButtonStepRequestDetails,
} from '@sectile/dom/spin-button'
import { replaceConnection } from '@sectile/dom/connection'
import type { FormControlMessages } from '@sectile/dom/form/messages'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { useFormControlFlags, useNativeInputFormControl, type FormControlPreparation } from './form/control.js'
import { prepareDraft } from './input/draft-preparation.js'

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
  readonly min: ComputedRef<string>
  readonly max: ComputedRef<string>
  readonly label: ComputedRef<string | undefined>
  readonly connection: ShallowRef<SpinButtonConnection | undefined>
  connect(input: HTMLInputElement, message: FormControlMessages): void
  disconnect(): void
  readonly prepareSubmission: FormControlPreparation
  reset(): void
  setInputComposing(composing: boolean): void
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
    pageStep: { type: Number, default: 10 },
    modelValue: { type: [Number, String], default: undefined },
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
    const flags = useFormControlFlags(props)
    const valueControlled = props.modelValue !== undefined
    const draftControlled = props.draft !== undefined
    const connection = shallowRef<SpinButtonConnection>()
    const inputElement = shallowRef<HTMLInputElement>()
    const initialValue = String(props.defaultValue ?? props.min)
    const initialDraft = props.defaultDraft
    const value = shallowRef(String(props.modelValue ?? initialValue))
    const draft = shallowRef<string | null>(props.draft !== undefined ? props.draft : initialDraft)
    const revision = shallowRef(0)
    const noDraftProposal = Symbol('no-draft-proposal')
    let proposedDraft: string | null | typeof noDraftProposal = noDraftProposal
    let message: FormControlMessages | undefined
    /** Whether the owner has yet to answer what the last submission committed. */
    let unanswered = false
    let inputComposing = false
    let reconnectPending = false
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null
    const state = computed<SpinButtonSlotProps>(() => ({
      value: value.value,
      draft: draft.value,
      text: draft.value ?? value.value,
      disabled: flags.value.disabled,
      readonly: flags.value.readonly,
    }))
    const min = computed(() => connection.value?.range.lower ?? String(props.min))
    const max = computed(() => connection.value?.range.upper ?? String(props.max))
    const label = computed(() => props.label)
    const update = (): void => {
      if (connection.value === undefined) return
      const snapshot = connection.value.getSnapshot()
      revision.value = snapshot.revision
      value.value = snapshot.state.value
      draft.value = snapshot.state.draft
    }
    const disconnect = (): void => {
      if (reconnectTimer !== null) clearTimeout(reconnectTimer)
      reconnectTimer = null
      reconnectPending = false
      inputComposing = false
      proposedDraft = noDraftProposal
      connection.value?.disconnect()
      connection.value = undefined
      inputElement.value = undefined
    }
    const connect = (input: HTMLInputElement): void => replaceConnection(() => {
      const pendingDraft = proposedDraft
      // Validate the whole replacement before retiring the accepted connection.
      const nextConnection = createSpinButton({
        input,
        min: String(props.min),
        max: String(props.max),
        step: String(props.step),
        policies: { ...props.policies, page: props.pageStep },
        ...(valueControlled ? { value: String(props.modelValue) } : { defaultValue: value.value }),
        ...(draftControlled
          ? { draft: pendingDraft === noDraftProposal ? props.draft as string | null : pendingDraft }
          : { defaultDraft: draft.value }),
        disabled: flags.value.disabled,
        readOnly: flags.value.readonly,
        message,
        ...(props.label === undefined ? {} : { label: props.label }),
        onValueChange: (next) => {
          unanswered ||= valueControlled
          emit('update:modelValue', next)
        },
        onDraftChange: (next) => {
          unanswered ||= draftControlled
          emit('update:draft', next)
          if (!draftControlled) return
          proposedDraft = next
          const proposal = next
          void nextTick(() => {
            if (connection.value === undefined || proposedDraft !== proposal) return
            proposedDraft = noDraftProposal
            sync()
          })
        },
        onStepRequest: (details) => { emit('stepRequest', details) },
        onUpdate: update,
      })
      disconnect()
      proposedDraft = pendingDraft
      inputElement.value = input
      connection.value = nextConnection
      update()
    })
    const reset = (): void => {
      queueMicrotask(() => {
        value.value = valueControlled ? String(props.modelValue) : initialValue
        draft.value = draftControlled ? props.draft as string | null : initialDraft
        proposedDraft = noDraftProposal
        if (inputElement.value !== undefined) connect(inputElement.value)
      })
    }
    const sync = (): void => {
      const target = connection.value
      if (target === undefined) return
      const result = target.syncControlledValues({
        ...(valueControlled ? { value: String(props.modelValue) } : {}),
        ...(draftControlled ? { draft: props.draft as string | null } : {}),
      })
      if (!result.ok) throw new TypeError('Controlled spin button state could not be synchronized.')
      update()
    }
    // An owner that renders in its own input handler gets here before the connection has seen the event. The typed text is
    // then in the element alone, and a connection that starts now would overwrite it, unless the owner answered already.
    const holdsUnreadText = (): boolean => {
      const target = connection.value
      return target !== undefined && inputElement.value?.value !== target.getText()
        && (!draftControlled || props.draft === target.getSnapshot().state.draft)
    }
    const requestReconnect = (): void => {
      if (inputComposing || holdsUnreadText()) reconnectLater()
      else if (inputElement.value !== undefined) connect(inputElement.value)
    }
    const setInputComposing = (composing: boolean): void => {
      inputComposing = composing
      if (!composing && reconnectPending) reconnectLater()
    }
    const reconnectLater = (): void => {
      reconnectPending = true
      if (inputComposing || reconnectTimer !== null) return
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null
        if (inputComposing || inputElement.value === undefined) return
        reconnectPending = false
        connect(inputElement.value)
      }, 0)
    }
    watch([() => props.min, () => props.max, () => props.step, () => props.pageStep, () => props.policies,
      () => props.modelValue, () => props.draft, () => flags.value.disabled, () => flags.value.readonly], (next, previous) => {
      proposedDraft = noDraftProposal
      if (next.slice(0, 5).some((value, index) => value !== previous[index]) || next[7] !== previous[7] || next[8] !== previous[8]) requestReconnect()
      else if (inputComposing && reconnectPending) return
      else if (!inputComposing && holdsUnreadText()) reconnectLater()
      else sync()
    })
    provide<SpinButtonContext>(spinButtonKey, {
      state, min, max, label, connection, disconnect, reset, setInputComposing,
      connect: (input, provided) => { message = provided; connect(input) },
      prepareSubmission: () => prepareDraft({
        prepare: () => { unanswered = false; return connection.value?.prepareSubmission() },
        unanswered: () => unanswered, held: () => [props.modelValue, props.draft],
      }),
      step: (event) => {
        if (connection.value?.handleEvent(event)) update()
      },
      // A step is available until its start, typed or committed, reaches the bound in its direction.
      canStep: (event) => {
        const range = connection.value?.range
        if (range === undefined) return Number(value.value) !== Number(event === 'increment' ? props.max : props.min)
        return getSpinButtonStepStart(range, state.value, props.policies?.parse) !== (event === 'increment' ? range.count : 0)
      },
      focusInput: () => inputElement.value?.focus({ preventScroll: true }),
    })
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as,
      asChild: props.asChild,
      'data-scope': 'spin-button',
      'data-part': 'root',
      'data-disabled': flags.value.disabled ? '' : undefined,
      'data-readonly': flags.value.readonly ? '' : undefined,
      'data-revision': String(revision.value),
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
    const renderServerValue = typeof window === 'undefined'
    onMounted(() => {
      if (input.value === null) throw new TypeError('SpinButtonInput must render an input element.')
      root.connect(input.value, participation.message)
    })
    onBeforeUnmount(root.disconnect)
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as,
      asChild: props.asChild,
      elementRef: (element: unknown) => { input.value = element instanceof HTMLInputElement ? element : null },
      type: 'text',
      name: props.name,
      form: props.form,
      required: props.required,
      inputmode: 'decimal',
      ...(renderServerValue ? { value: root.state.value.text } : {}),
      ...(root.state.value.disabled ? { disabled: true } : {}),
      readonly: root.state.value.readonly,
      onCompositionstart: () => root.setInputComposing(true),
      onCompositionend: () => root.setInputComposing(false),
      ...getSpinButtonInputAttributes({
        min: root.min.value, max: root.max.value, value: root.state.value.value,
        disabled: root.state.value.disabled, readOnly: root.state.value.readonly,
        ...(root.label.value === undefined ? {} : { label: root.label.value }),
      }),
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
