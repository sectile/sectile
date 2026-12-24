import {
  computed, defineComponent, h, inject, mergeProps, nextTick, onBeforeUnmount, onMounted, provide,
  shallowRef, watch, type ComputedRef, type PropType, type ShallowRef, type SlotsType, type VNodeChild,
} from 'vue'
import {
  createTagsInput, getTagsInputRemoveLabel, getTagsInputRootAttributes, getTagsInputTagAttributes,
  type TagsInputConnection, type TagsInputPolicies, type TagsInputRemoveLabelResolver,
} from '@sectile/dom/tags-input'
import { replaceConnection } from '@sectile/dom/connection'
export type { TagsInputRemoveLabelResolver } from '@sectile/dom/tags-input'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { renderNamedPart } from './internal/part-contract.js'
import { visuallyHiddenInputStyle } from './input/native-input.js'
import { provideFormControlOwner } from './form/control.js'
import {
  hiddenValueSubmissionCapabilities,
  useCompositeFormControl,
  useFormSubmissionProps,
  useFormControlFlags,
} from './form/control.js'
import { useHostDirection } from './host-provider.js'

export interface TagsInputRootProps {
  readonly modelValue?: readonly string[]
  readonly defaultValue?: readonly string[]
  readonly inputValue?: string
  readonly defaultInputValue?: string
  readonly disabled?: boolean
  readonly?: boolean
  readonly label?: string
  readonly removeLabel?: TagsInputRemoveLabelResolver
  readonly name?: string
  readonly form?: string
  readonly required?: boolean
  readonly policies?: TagsInputPolicies
  /** Splits pasted text that contains a comma or line break into tags and emits `paste`. */
  readonly splitPaste?: boolean
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}
export interface TagsInputRootSlotProps { readonly value: readonly string[]; readonly inputValue: string; readonly disabled: boolean; readonly: boolean }
export interface TagsInputItemProps { readonly index: number; readonly as?: PrimitiveAs; readonly asChild?: boolean }
export interface TagsInputItemSlotProps { readonly index: number; readonly value: string; readonly disabled: boolean; readonly: boolean }
export interface TagsInputPartProps { readonly as?: PrimitiveAs; readonly asChild?: boolean }

interface RootContext {
  readonly state: ComputedRef<TagsInputRootSlotProps>
  readonly label: ComputedRef<string>
  readonly removeLabel: ComputedRef<TagsInputRemoveLabelResolver | undefined>
  /** The connection's current tag, whose removal control is the tags' only Tab stop. */
  readonly current: Readonly<ShallowRef<number | null>>
  registerRoot(element?: HTMLElement): void
  registerInput(element?: HTMLInputElement): void
  registerDelete(element: HTMLElement, index: number): void
  setInputComposing(composing: boolean): void
  clear(): void
}
interface ItemContext { readonly state: ComputedRef<TagsInputItemSlotProps> }
const rootKey = Symbol('SectileTagsInputRoot')
const itemKey = Symbol('SectileTagsInputItem')
const partProps = {
  as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'span' }, asChild: { type: Boolean, default: false },
}

export const TagsInputRoot = defineComponent({
  __sectileFormLabelMode: 'labelledby',
  name: 'SectileTagsInputRoot', inheritAttrs: false,
  props: {
    modelValue: { type: Array as PropType<readonly string[]>, default: undefined },
    defaultValue: { type: Array as PropType<readonly string[]>, default: () => [] },
    inputValue: { type: String, default: undefined }, defaultInputValue: { type: String, default: '' },
    disabled: { type: Boolean, default: false }, readonly: { type: Boolean, default: false },
    label: { type: String, default: 'Tags' }, name: { type: String, default: undefined },
    removeLabel: { type: Function as PropType<TagsInputRemoveLabelResolver>, default: undefined },
    form: { type: String, default: undefined }, required: { type: Boolean, default: false },
    policies: { type: Object as PropType<TagsInputPolicies>, default: undefined },
    splitPaste: { type: Boolean, default: false },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false },
  },
  emits: {
    'update:modelValue': (_value: readonly string[]): boolean => true,
    'update:inputValue': (_value: string): boolean => true,
    paste: (_added: readonly string[], _skipped: readonly string[]): boolean => true,
  },
  slots: Object as SlotsType<{ default: (props: TagsInputRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, slots }) {
    const flags = useFormControlFlags(props)
    const direction = useHostDirection()
    const root = shallowRef<HTMLElement | null>(null); const input = shallowRef<HTMLInputElement | null>(null)
    const submissionElements: Array<HTMLInputElement | null> = []
    const initialTags = Object.freeze([...props.defaultValue])
    const initialInput = props.defaultInputValue
    const submissionProps = useFormSubmissionProps({ element: () => null, capabilities: hiddenValueSubmissionCapabilities }, props)
    const participation = useCompositeFormControl({
      root,
      focusTarget: input,
      submissions: () => state.value.value.map((_, index) => ({
        element: () => submissionElements[index] ?? null,
        capabilities: hiddenValueSubmissionCapabilities,
      })),
      reset: () => {
        queueMicrotask(() => {
          if (!valueControlled) localTags.value = initialTags
          if (!inputControlled) localInput.value = initialInput
          connect()
        })
      },
    })
    provideFormControlOwner()
    const connection = shallowRef<TagsInputConnection>()
    const localTags = shallowRef<readonly string[]>(props.modelValue ?? initialTags)
    const localInput = shallowRef(props.inputValue ?? props.defaultInputValue)
    // A connection starts with the input current; afterwards this mirrors its published current tag.
    const current = shallowRef<number | null>(null)
    const valueControlled = props.modelValue !== undefined; const inputControlled = props.inputValue !== undefined
    let proposedInputValue: string | null = null
    let connectedInput: HTMLInputElement | null = null
    let inputComposing = false
    let reconnectPending = false
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null
    let mounted = false
    const state = computed<TagsInputRootSlotProps>(() => Object.freeze({
      value: props.modelValue ?? localTags.value, inputValue: props.inputValue ?? localInput.value,
      disabled: flags.value.disabled, readonly: flags.value.readonly,
    }))
    const refresh = (): void => {
      const snapshot = connection.value?.getSnapshot().state
      if (snapshot === undefined) return
      localTags.value = snapshot.tags; localInput.value = snapshot.draft; current.value = snapshot.current
      refreshDeletes()
    }
    const refreshDeletes = (): void => {
      if (root.value === null || connection.value === undefined) return
      root.value.querySelectorAll<HTMLElement>('[data-sectile-tags-delete]').forEach((element) => {
        connection.value?.setTagAttributes(element, Number(element.dataset['sectileTagsDelete']))
      })
    }
    const syncControlledValues = (): void => {
      if (connection.value === undefined) return
      const result = connection.value.syncControlledValues({
        ...(valueControlled ? { value: props.modelValue as readonly string[] } : {}),
        ...(inputControlled ? { inputValue: props.inputValue as string } : {}),
      })
      if (!result.ok) {
        if (result.error.code === 'invalid-tags-input-current') { requestConnect(); return }
        throw new TypeError(result.error.message)
      }
      refresh()
    }
    const connect = (): void => replaceConnection(() => {
      connection.value?.disconnect()
      connection.value = undefined
      connectedInput = input.value
      if (!mounted || root.value === null || connectedInput === null) return
      connection.value = createTagsInput({
        root: root.value, input: connectedInput, direction: direction.value,
        removeLabel: (value, index) => props.removeLabel?.(value, index),
        ...(props.policies === undefined ? {} : { policies: props.policies }),
        splitPaste: props.splitPaste, onPaste: (added, skipped) => emit('paste', added, skipped),
        ...(valueControlled ? { value: props.modelValue as readonly string[] } : { defaultValue: localTags.value }),
        ...(inputControlled
          ? { inputValue: proposedInputValue ?? props.inputValue as string }
          : { defaultInputValue: localInput.value }),
        disabled: flags.value.disabled, readOnly: flags.value.readonly, label: props.label,
        onValueChange: (next) => { localTags.value = next; emit('update:modelValue', next) },
        onInputValueChange: (next) => {
          localInput.value = next
          emit('update:inputValue', next)
          if (!inputControlled) return
          proposedInputValue = next
          const proposal = next
          void nextTick(() => {
            if (connection.value === undefined || proposedInputValue !== proposal) return
            proposedInputValue = null
            syncControlledValues()
          })
        },
        onUpdate: refresh,
      })
      refresh()
    })
    // An owner that renders in its own input handler gets here before the connection has seen the event. The typed text is
    // then in the element alone, and a connection that starts now would overwrite it, unless the owner answered already.
    const holdsUnreadText = (): boolean => {
      const draft = connection.value?.getSnapshot().state.draft
      return draft !== undefined && connectedInput?.value !== draft && (!inputControlled || props.inputValue === draft)
    }
    const requestConnect = (): void => {
      if (inputComposing || reconnectPending || holdsUnreadText()) reconnectLater()
      else connect()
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
        if (!mounted || inputComposing) return
        reconnectPending = false
        connect()
      }, 0)
    }
    provide<RootContext>(rootKey, {
      state, label: computed(() => props.label),
      removeLabel: computed(() => props.removeLabel), current,
      registerRoot: (element) => { root.value = element ?? null }, registerInput: (element) => { input.value = element ?? null },
      registerDelete: (element, index) => connection.value?.setTagAttributes(element, index),
      setInputComposing,
      clear: () => { for (let index = state.value.value.length - 1; index >= 0; index -= 1) connection.value?.handleEvent({ type: 'remove', index }) },
    })
    onMounted(() => { mounted = true; connect() })
    onBeforeUnmount(() => {
      mounted = false
      if (reconnectTimer !== null) clearTimeout(reconnectTimer)
      reconnectTimer = null
      reconnectPending = false
      proposedInputValue = null
      connection.value?.disconnect()
      connection.value = undefined
    })
    watch([() => flags.value.disabled, () => flags.value.readonly, () => props.label, () => props.policies, () => props.splitPaste, direction], requestConnect)
    watch(() => props.removeLabel, refreshDeletes, { flush: 'post' })
    watch([() => props.modelValue, () => props.inputValue], () => {
      proposedInputValue = null
      if (!inputComposing && holdsUnreadText()) reconnectLater()
      else syncControlledValues()
    })
    return (): VNodeChild => {
      const visual = h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, elementRef: (node: unknown) => { root.value = node instanceof HTMLElement ? node : null },
        ...getTagsInputRootAttributes({ direction: direction.value, disabled: flags.value.disabled, ...(props.label === undefined ? {} : { label: props.label }) }),
        'data-scope': 'tags-input', 'data-part': 'root',
        'data-disabled': flags.value.disabled ? '' : undefined, 'data-readonly': flags.value.readonly ? '' : undefined,
      }, participation.controlProps.value), { default: () => slots['default']?.(state.value) })
      if (!participation.participating && props.name === undefined && props.form === undefined) return visual
      return [visual, ...state.value.value.map((tag, index) => h('input', {
        ref: (element: unknown) => {
          submissionElements[index] = element instanceof HTMLInputElement ? element : null
        },
        type: 'hidden', ...submissionProps.value, value: tag,
        style: visuallyHiddenInputStyle,
      }))]
    }
  },
})

export type TagsInputValueChangeHandler = (value: readonly string[]) => void
export type TagsInputInputValueChangeHandler = (value: string) => void
export type TagsInputPasteHandler = (added: readonly string[], skipped: readonly string[]) => void

export const TagsInputItem = defineComponent({
  name: 'SectileTagsInputItem', inheritAttrs: false,
  props: { index: { type: Number, required: true }, ...partProps },
  slots: Object as SlotsType<{ default: (props: TagsInputItemSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('TagsInputItem')
    const state = computed<TagsInputItemSlotProps>(() => ({
      index: props.index, value: root.state.value.value[props.index] ?? '',
      disabled: root.state.value.disabled, readonly: root.state.value.readonly,
    }))
    provide<ItemContext>(itemKey, { state })
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, 'data-scope': 'tags-input', 'data-part': 'item', 'data-index': props.index,
    }), { default: () => slots['default']?.(state.value) })
  },
})

export const TagsInputItemText = defineComponent({
  name: 'SectileTagsInputItemText', inheritAttrs: false, props: partProps,
  slots: Object as SlotsType<{ default: (props: TagsInputItemSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const item = useItem('TagsInputItemText')
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, 'data-scope': 'tags-input', 'data-part': 'item-text',
    }), { default: () => slots['default']?.(item.state.value) ?? item.state.value.value })
  },
})

export const TagsInputItemDelete = defineComponent({
  name: 'SectileTagsInputItemDelete', inheritAttrs: false,
  props: { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' }, asChild: { type: Boolean, default: false } },
  slots: Object as SlotsType<{ default: (props: TagsInputItemSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('TagsInputItemDelete'); const item = useItem('TagsInputItemDelete')
    return (): VNodeChild => renderNamedPart(props, mergeProps(attrs, {
      type: props.as === 'button' ? 'button' : undefined,
      elementRef: (node: unknown) => { if (node instanceof HTMLElement) root.registerDelete(node, item.state.value.index) },
      ...getTagsInputTagAttributes({ index: item.state.value.index, current: root.current.value }),
      'data-sectile-tags-delete': item.state.value.index, 'data-scope': 'tags-input', 'data-part': 'item-delete',
      disabled: item.state.value.disabled || item.state.value.readonly,
    }), { default: () => slots['default']?.(item.state.value) ?? [] },
    () => getTagsInputRemoveLabel(item.state.value.value, item.state.value.index, root.removeLabel.value))
  },
})

export const TagsInputInput = defineComponent({
  name: 'SectileTagsInputInput', inheritAttrs: false,
  props: { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'input' }, asChild: { type: Boolean, default: false } },
  setup(props, { attrs }) {
    const root = useRoot('TagsInputInput')
    const renderServerValue = typeof window === 'undefined'
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild,
      elementRef: (node: unknown) => root.registerInput(node instanceof HTMLInputElement ? node : undefined),
      type: 'text',
      ...(renderServerValue ? { value: root.state.value.inputValue } : {}),
      ...(root.state.value.disabled ? { disabled: true } : {}),
      readonly: root.state.value.readonly, ...(root.label.value === undefined ? {} : { 'aria-label': root.label.value }),
      onCompositionstart: () => root.setInputComposing(true),
      onCompositionend: () => root.setInputComposing(false),
      'data-scope': 'tags-input', 'data-part': 'input',
    }))
  },
})

export const TagsInputClear = defineComponent({
  name: 'SectileTagsInputClear', inheritAttrs: false,
  props: { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' }, asChild: { type: Boolean, default: false } },
  slots: Object as SlotsType<{ default: (props: TagsInputRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('TagsInputClear')
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, type: props.as === 'button' ? 'button' : undefined,
      ...(root.state.value.disabled || root.state.value.readonly || root.state.value.value.length === 0 ? { disabled: true } : {}),
      onClick: root.clear, 'data-scope': 'tags-input', 'data-part': 'clear',
    }), { default: () => slots['default']?.(root.state.value) })
  },
})

function useRoot(part: string): RootContext { const root = inject<RootContext>(rootKey); if (root === undefined) throw new TypeError(`${part} must be used inside TagsInputRoot.`); return root }
function useItem(part: string): ItemContext { const item = inject<ItemContext>(itemKey); if (item === undefined) throw new TypeError(`${part} must be used inside TagsInputItem.`); return item }
