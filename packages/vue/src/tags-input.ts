import {
  computed, defineComponent, h, inject, mergeProps, provide, shallowRef, watch,
  type ComputedRef, type PropType, type SlotsType, type VNodeChild,
} from 'vue'
import {
  connectTagsInput, createTagsInputController, getTagsInputRemoveLabel, getTagsInputRootAttributes, getTagsInputTagAttributes,
  type TagsInputChange, type TagsInputConfiguration, type TagsInputConnection, type TagsInputControlledValues,
  type TagsInputController, type TagsInputPolicies, type TagsInputRemoveLabelResolver, type TagsInputState,
} from '@sectile/dom/tags-input'
export type { TagsInputChange, TagsInputRemoveLabelResolver } from '@sectile/dom/tags-input'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { keepIDs } from './internal/collection.js'
import { keepRules, ownedValue, useCompositeControl } from './internal/composite-control.js'
import { useItemElement, type ElementRegistry } from './internal/element-connection.js'
import { ownedTextValue, type TextModelModifiers } from './internal/owned-text.js'
import { renderNamedPart } from './internal/part-contract.js'
import { withSubmission } from './internal/template-scope.js'
import { visuallyHiddenInputStyle } from './input/native-input.js'
import {
  hiddenValueSubmissionCapabilities,
  provideFormControlOwner,
  useCompositeFormControl,
  useFormSubmissionProps,
  useFormControlFlags,
} from './form/control.js'
import { useHostDirection } from './host-provider.js'

export interface TagsInputRootProps {
  readonly modelValue?: readonly string[]
  readonly defaultValue?: readonly string[]
  readonly inputValue?: string
  readonly inputValueModifiers?: Pick<TextModelModifiers, 'trim'>
  readonly defaultInputValue?: string
  readonly disabled?: boolean
  readonly?: boolean
  readonly label?: string
  readonly removeLabel?: TagsInputRemoveLabelResolver
  readonly name?: string
  readonly form?: string
  readonly required?: boolean
  readonly policies?: TagsInputPolicies
  /** Splits pasted text that contains a comma or line break into tags. */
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
  /** The tag that a person is on, whose removal control is the only Tab stop of the tags. */
  readonly current: ComputedRef<number | null>
  readonly tags: ElementRegistry
  readonly setInput: (node: unknown) => void
  /** A person is done with the text of the input. */
  readonly finishInput: () => void
  readonly clear: () => void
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
    inputValueModifiers: { type: Object as PropType<Pick<TextModelModifiers, 'trim'>>, default: undefined },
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
    announce: (_change: TagsInputChange): boolean => true,
  },
  slots: Object as SlotsType<{ default: (props: TagsInputRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, slots, expose }) {
    type State = TagsInputState
    type Configuration = TagsInputConfiguration
    const flags = useFormControlFlags(props), direction = useHostDirection()
    const input = shallowRef<HTMLInputElement>()
    const policies = computed<TagsInputPolicies | undefined>((previous) => keepRules(previous, props.policies))
    const inputValue = ownedTextValue<State, Configuration>({
      name: ['TagsInputRoot', 'inputValue'], read: () => props.inputValue, modifiers: () => props.inputValueModifiers,
      element: () => input.value, initial: props.defaultInputValue, kept: ({ draft }) => draft,
      tell: (text) => { emit('update:inputValue', text) }, awaitAnswer: () => { awaitAnswer() },
    })
    const { state: held, configuration, awaitAnswer, reset, connected } = useCompositeControl<
      State, Configuration, TagsInputControlledValues, TagsInputController, TagsInputConnection
    >({
      configuration: computed<Configuration>(() => ({
        disabled: flags.value.disabled, readOnly: flags.value.readonly, direction: direction.value, label: props.label, splitPaste: props.splitPaste,
        ...(policies.value === undefined ? {} : { policies: policies.value }),
        ...(props.removeLabel === undefined ? {} : { removeLabel: props.removeLabel }),
      })),
      values: {
        value: ownedValue<State, Configuration, readonly string[]>({
          name: ['TagsInputRoot', 'modelValue'], initial: Object.freeze([...props.defaultValue]),
          read: (previous) => props.modelValue === undefined ? undefined : keepIDs(previous, props.modelValue),
          tell: (value) => { emit('update:modelValue', value) },
        }),
        inputValue,
      },
      create: (options) => createTagsInputController({ ...options, onAnnounce: (change) => { emit('announce', change) } }),
      connect: (controller, root) => input.value === undefined ? undefined
        : connectTagsInput({ controller, root, input: input.value }),
    })
    watch(input, connected.reconnect, { flush: 'sync' })

    const state = computed<TagsInputRootSlotProps>(() => {
      const { tags, draft } = held.value, { disabled = false, readOnly = false } = configuration.value
      return Object.freeze({ value: tags, inputValue: draft, disabled, readonly: readOnly })
    })
    const submissionElements: Array<HTMLInputElement | null> = []
    const submissionProps = useFormSubmissionProps({ element: () => null, capabilities: hiddenValueSubmissionCapabilities }, props)
    const participation = useCompositeFormControl({
      root: connected.element,
      focusTarget: input,
      submissions: () => state.value.value.map((_, index) => ({
        element: () => submissionElements[index] ?? null,
        capabilities: hiddenValueSubmissionCapabilities,
      })),
      reset: () => {
        reset()
        // The browser put back the text as it was first rendered.
        connected.current()?.refresh()
      },
      multiple: () => !state.value.disabled,
    })
    provideFormControlOwner()
    provide<RootContext>(rootKey, {
      state, label: computed(() => props.label), removeLabel: computed(() => props.removeLabel), current: computed(() => held.value.current),
      tags: connected.registry((connection, element, index) => { connection.setTagAttributes(element, Number(index)) },
        (connection, element) => { connection.releaseTag(element) }),
      setInput: (node) => { input.value = typeof HTMLInputElement !== 'undefined' && node instanceof HTMLInputElement ? node : undefined },
      finishInput: inputValue.finish,
      clear: () => { connected.current()?.handleEvent('clear') },
    })
    expose(connected.handle)
    return (): VNodeChild => {
      const { disabled, readonly } = state.value
      const visual = h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, elementRef: connected.setElement,
        ...getTagsInputRootAttributes({ direction: direction.value, disabled, ...(props.label === undefined ? {} : { label: props.label }) }),
        'data-scope': 'tags-input', 'data-part': 'root',
        'data-disabled': disabled ? '' : undefined, 'data-readonly': readonly ? '' : undefined,
      }, participation.controlProps.value), { default: () => slots['default']?.(state.value) })
      if (!participation.participating && props.name === undefined && props.form === undefined) return visual
      return withSubmission(visual, ...state.value.value.map((tag, index) => h('input', {
        ref: (element: unknown) => {
          submissionElements[index] = element instanceof HTMLInputElement ? element : null
        },
        type: 'hidden', ...submissionProps.value, value: tag,
        style: visuallyHiddenInputStyle,
      })))
    }
  },
})

export type TagsInputValueChangeHandler = (value: readonly string[]) => void
export type TagsInputInputValueChangeHandler = (value: string) => void
export type TagsInputAnnounceHandler = (change: TagsInputChange) => void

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
    const root = useRoot('TagsInputItemDelete'), item = useItem('TagsInputItemDelete')
    const elementRef = useItemElement(() => String(item.state.value.index), root.tags)
    return (): VNodeChild => renderNamedPart(props, mergeProps(attrs, {
      type: props.as === 'button' ? 'button' : undefined, elementRef,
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
      as: props.as, asChild: props.asChild, elementRef: root.setInput, onChange: root.finishInput,
      type: 'text',
      ...(renderServerValue ? { value: root.state.value.inputValue } : {}),
      ...(root.state.value.disabled ? { disabled: true } : {}),
      readonly: root.state.value.readonly, ...(root.label.value === undefined ? {} : { 'aria-label': root.label.value }),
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
