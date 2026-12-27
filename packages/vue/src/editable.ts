import {
  computed,
  defineComponent,
  h,
  inject,
  mergeProps,
  provide,
  shallowRef,
  watch,
  type ComputedRef,
  type PropType,
  type ShallowRef,
  type SlotsType,
  type VNodeChild,
} from 'vue'
import {
  connectEditable,
  createEditableController,
  getEditableInputAttributes,
  type EditableConfiguration,
  type EditableConnection,
  type EditableControlledValues,
  type EditableController,
  type EditableParts,
  type EditablePolicies,
  type EditableState,
} from '@sectile/dom/editable'
import type { FormControlMessages } from '@sectile/dom/form/messages'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { useFormControlFlags, useFormControlStandIn, useNativeInputFormControl, type FormControlPreparation } from './form/control.js'
import { keepRules, ownedValue, useCompositeControl } from './internal/composite-control.js'

export interface EditableRootProps {
  readonly modelValue?: string
  readonly defaultValue?: string
  readonly disabled?: boolean
  readonly?: boolean
  readonly submitOnBlur?: boolean
  readonly policies?: EditablePolicies
  readonly name?: string
  readonly label?: string
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

export interface EditableRootSlotProps {
  readonly value: string
  readonly draft: string
  readonly editing: boolean
  readonly disabled: boolean
  readonly: boolean
  /** Whether the draft being edited would be rejected on commit by the policies. */
  readonly invalid: boolean
}

export interface EditablePartProps {
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}
export interface EditableInputExpose { readonly element: HTMLInputElement | HTMLTextAreaElement | null }

type PartName = keyof EditableParts
type PartElements = { readonly [Name in PartName]: ShallowRef<NonNullable<EditableParts[Name]> | null> }

interface EditableContext {
  readonly slotProps: ComputedRef<EditableRootSlotProps>
  readonly elements: PartElements
  readonly name: ComputedRef<string | undefined>
  readonly inputAttributes: ComputedRef<Readonly<Record<string, string | undefined>>>
  readonly prepareSubmission: FormControlPreparation
  readonly reset: () => void
  setMessages(messages: FormControlMessages): void
}

const editableContextKey = Symbol('SectileEditable')
const partProps = {
  as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' },
  asChild: { type: Boolean, default: false },
}

export const EditableRoot = defineComponent({
  name: 'SectileEditableRoot',
  inheritAttrs: false,
  props: {
    modelValue: { type: String, default: undefined },
    defaultValue: { type: String, default: '' },
    disabled: { type: Boolean, default: false },
    readonly: { type: Boolean, default: false },
    submitOnBlur: { type: Boolean, default: false },
    policies: { type: Object as PropType<EditablePolicies>, default: undefined },
    name: { type: String, default: undefined },
    label: { type: String, default: undefined },
    ...partProps,
  },
  emits: {
    'update:modelValue': (_value: string): boolean => true,
    /** An edit began or ended. It is no model, because the control decides when. */
    editingChange: (_editing: boolean): boolean => true,
  },
  slots: Object as SlotsType<{ default: (props: EditableRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, slots, expose }) {
    const flags = useFormControlFlags(props)
    const elements: PartElements = {
      preview: shallowRef(null), input: shallowRef(null),
      editTrigger: shallowRef(null), submitTrigger: shallowRef(null), cancelTrigger: shallowRef(null),
    }
    /** The elements that are there, once a value can be shown and changed. */
    const readParts = (): EditableParts | undefined => {
      const preview = elements.preview.value, input = elements.input.value
      if (preview === null || input === null) return undefined
      const { editTrigger: { value: editTrigger }, submitTrigger: { value: submitTrigger }, cancelTrigger: { value: cancelTrigger } } = elements
      return {
        preview, input, ...(editTrigger === null ? {} : { editTrigger }),
        ...(submitTrigger === null ? {} : { submitTrigger }), ...(cancelTrigger === null ? {} : { cancelTrigger }),
      }
    }
    let messages: FormControlMessages | undefined
    const policies = computed<EditablePolicies | undefined>((previous) => keepRules(previous, props.policies))
    const { controller, state, configuration, reset, connected } = useCompositeControl<
      EditableState, EditableConfiguration, EditableControlledValues, EditableController, EditableConnection
    >({
      configuration: computed<EditableConfiguration>(() => ({
        disabled: flags.value.disabled, readOnly: flags.value.readonly, submitOnBlur: props.submitOnBlur,
        ...(policies.value === undefined ? {} : { policies: policies.value }),
        ...(props.label === undefined ? {} : { label: props.label }),
      })),
      values: {
        value: ownedValue<EditableState, EditableConfiguration, string>({
          name: ['EditableRoot', 'modelValue'], read: () => props.modelValue, initial: props.defaultValue,
          tell: (value) => { emit('update:modelValue', value) },
        }),
      },
      create: (options) => createEditableController({ ...options, onEditingChange: (editing) => { emit('editingChange', editing) } }),
      connect: (editable, root) => {
        const parts = readParts()
        return parts === undefined ? undefined : connectEditable({
          ...parts, controller: editable, root, message: (issue, details) => messages?.(issue, details) ?? '',
        })
      },
    })
    // The page is patched as a whole before the control takes over the elements that are new in it.
    watch(Object.values(elements), () => {
      const parts = readParts(), connection = connected.current()
      if (parts === undefined || connection === undefined) connected.reconnect()
      else connection.setParts(parts)
    }, { flush: 'post' })

    const slotProps = computed<EditableRootSlotProps>(() => {
      const { disabled = false, readOnly = false } = configuration.value
      const invalid = state.value.editing && !controller.canCommit()
      return Object.freeze({ ...state.value, disabled, readonly: readOnly, invalid })
    })
    provide<EditableContext>(editableContextKey, {
      slotProps, elements, name: computed(() => props.name),
      inputAttributes: computed(() => getEditableInputAttributes(props.label === undefined ? {} : { label: props.label })),
      prepareSubmission: () => connected.current()?.prepareSubmission(),
      reset: () => {
        connected.current()?.handleEvent('cancel')
        reset()
        // The browser put back the text as it was first rendered.
        connected.current()?.refresh()
      },
      setMessages: (next) => { messages = next },
    })
    expose(connected.handle)

    return (): VNodeChild => {
      const { editing, disabled, readonly } = slotProps.value
      return h(Primitive, mergeProps(attrs, {
        as: props.as,
        asChild: props.asChild,
        elementRef: connected.setElement,
        'data-scope': 'editable',
        'data-part': 'root',
        'data-state': editing ? 'editing' : 'idle',
        'data-disabled': disabled ? '' : undefined,
        'data-readonly': readonly ? '' : undefined,
      }), { default: () => slots['default']?.(slotProps.value) })
    }
  },
})

export type EditableValueChangeHandler = (value: string) => void
export type EditableEditingChangeHandler = (editing: boolean) => void

export const EditableArea = defineComponent({
  name: 'SectileEditableArea', inheritAttrs: false, props: partProps,
  slots: Object as SlotsType<{ default: (props: EditableRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const { slotProps } = useEditableContext('EditableArea')
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild,
      'data-scope': 'editable', 'data-part': 'area',
      'data-state': slotProps.value.editing ? 'editing' : 'idle',
    }), { default: () => slots['default']?.(slotProps.value) })
  },
})

export const EditablePreview = defineComponent({
  name: 'SectileEditablePreview', inheritAttrs: false,
  props: { ...partProps, as: { ...partProps.as, default: 'span' } },
  slots: Object as SlotsType<{ default: (props: EditableRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const { slotProps, elements } = useEditableContext('EditablePreview')
    const elementRef = (element: unknown): void => { elements.preview.value = element as HTMLElement | null }
    const standIn = useFormControlStandIn()
    return (): VNodeChild => h(Primitive, mergeProps(standIn(attrs), {
      as: props.as, asChild: props.asChild, elementRef,
      hidden: slotProps.value.editing,
      tabindex: slotProps.value.disabled ? -1 : 0,
      'data-scope': 'editable', 'data-part': 'preview',
    }), { default: () => slots['default']?.(slotProps.value) })
  },
})

export const EditableInput = defineComponent({
  name: 'SectileEditableInput', inheritAttrs: false,
  props: {
    multiline: { type: Boolean, default: false },
    type: { type: String, default: 'text' },
    name: { type: String, default: undefined },
    form: { type: String, default: undefined },
    required: { type: Boolean, default: false },
  },
  setup(props, { attrs, expose }) {
    const { slotProps, elements: { input }, name, inputAttributes, prepareSubmission, reset, setMessages } = useEditableContext('EditableInput')
    expose({ get element() { return input.value } })
    const participation = useNativeInputFormControl(input, { reset, prepareSubmission })
    setMessages(participation.message)
    const renderServerValue = typeof window === 'undefined'
    // An input method writes into the element that it started in, so another one waits for its end.
    const composing = shallowRef(false)
    const multiline = computed<boolean>((previous) => composing.value ? previous ?? props.multiline : props.multiline)
    return (): VNodeChild => h(multiline.value ? 'textarea' : 'input', mergeProps(attrs, {
      ref: (element: unknown) => { input.value = element as HTMLInputElement | HTMLTextAreaElement | null },
      ...(multiline.value ? {} : { type: props.type }),
      name: props.name ?? name.value,
      form: props.form,
      required: props.required,
      ...(renderServerValue ? { value: slotProps.value.draft } : {}),
      hidden: !slotProps.value.editing,
      disabled: slotProps.value.disabled,
      readonly: slotProps.value.readonly,
      ...inputAttributes.value,
      onCompositionstart: () => { composing.value = true },
      onCompositionend: () => { composing.value = false },
      'data-scope': 'editable', 'data-part': 'input',
      'data-multiline': multiline.value ? 'true' : undefined,
    }, participation.controlProps.value))
  },
})

export const EditableEditTrigger = createTrigger('Edit', 'editTrigger', 'edit-trigger', false)
export const EditableSubmitTrigger = createTrigger('Submit', 'submitTrigger', 'submit-trigger', true)
export const EditableCancelTrigger = createTrigger('Cancel', 'cancelTrigger', 'cancel-trigger', true)

function createTrigger(
  label: string,
  key: 'editTrigger' | 'submitTrigger' | 'cancelTrigger',
  part: string,
  editing: boolean,
) {
  return defineComponent({
    name: `SectileEditable${label}Trigger`, inheritAttrs: false,
    props: { ...partProps, as: { ...partProps.as, default: 'button' } },
    slots: Object as SlotsType<{ default: (props: EditableRootSlotProps) => VNodeChild }>,
    setup(props, { attrs, slots }) {
      const { slotProps, elements } = useEditableContext(`Editable${label}Trigger`)
      const elementRef = (element: unknown): void => { elements[key].value = element as HTMLElement | null }
      return (): VNodeChild => h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, elementRef,
        ...(props.as === 'button' && !props.asChild ? { type: 'button' } : {}),
        hidden: slotProps.value.editing !== editing,
        disabled: slotProps.value.disabled,
        'data-scope': 'editable', 'data-part': part,
      }), { default: () => slots['default']?.(slotProps.value) })
    },
  })
}

function useEditableContext(part: string): EditableContext {
  const context = inject<EditableContext>(editableContextKey)
  if (context === undefined) throw new TypeError(`${part} must be used inside EditableRoot.`)
  return context
}
