import {
  computed,
  defineComponent,
  h,
  inject,
  mergeProps,
  onBeforeUnmount,
  onMounted,
  provide,
  shallowRef,
  watch,
  type InjectionKey,
  type PropType,
  type SlotsType,
  type VNodeChild,
} from 'vue'
import {
  createCascadeList,
  getCascadeListItemAttributes,
  type CascadeListConnection,
  type CascadeListItemDefinition,
  type CascadeListPolicies,
} from '@sectile/dom/cascade-list'
import { replaceConnection } from '@sectile/dom/connection'
import { holdsFocus } from '@sectile/dom/interaction'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { useHostDirection } from './host-provider.js'
import { visuallyHiddenInputStyle } from './input/native-input.js'
import { provideFormControlOwner } from './form/control.js'
import {
  hiddenSelectSubmissionCapabilities,
  useCompositeFormControl,
  useFormSubmissionProps,
  useFormControlFlags,
} from './form/control.js'
import { captureCollectionSlot } from './internal/collection.js'
import { useControlledStateInvariant } from './internal/controlled-state.js'
import { highlightEmits, highlightProps, useOwnedHighlight, type HighlightProps } from './internal/highlight.js'
import { withSubmission } from './internal/template-scope.js'
import { useConditionalPresenceRegistry } from './presence/conditional-presence.js'
import {
  cascadeChoicePartProps,
  createCascadeChoiceParts,
  useCascadeChoiceOwner,
  type CascadeChoiceColumnProps,
  type CascadeChoiceColumnSlotProps,
  type CascadeChoiceItemContext,
  type CascadeChoiceItemIndicatorProps,
  type CascadeChoiceItemProps,
  type CascadeChoiceItemSlotProps,
  type CascadeChoicePartProps,
  type CascadeChoiceRootContext,
  type CascadeChoiceRootState,
} from './internal/cascade-choice.js'

export interface CascadeListRootProps extends HighlightProps {
  readonly nodes: readonly CascadeListItemDefinition<string>[]
  readonly modelValue?: string | null
  readonly defaultValue?: string | null
  readonly disabledItems?: readonly string[]
  readonly disabled?: boolean
  readonly?: boolean
  readonly label?: string
  readonly name?: string
  readonly form?: string
  readonly required?: boolean
  readonly textValue?: (id: string) => string
  readonly policies?: CascadeListPolicies<string>
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

export type CascadeListTextValueResolver = NonNullable<CascadeListRootProps['textValue']>
export interface CascadeListRootSlotProps extends CascadeChoiceRootState {}
export type CascadeListColumnProps = CascadeChoiceColumnProps
export type CascadeListColumnSlotProps = CascadeChoiceColumnSlotProps
export type CascadeListItemProps = CascadeChoiceItemProps
export type CascadeListItemSlotProps = CascadeChoiceItemSlotProps
export type CascadeListItemIndicatorProps = CascadeChoiceItemIndicatorProps
export type CascadeListPartProps = CascadeChoicePartProps

interface RootContext extends CascadeChoiceRootContext<CascadeListRootSlotProps> {}

const rootKey: InjectionKey<RootContext> = Symbol('SectileCascadeListRoot')
const itemKey: InjectionKey<CascadeChoiceItemContext> = Symbol('SectileCascadeListItem')
const partProps = cascadeChoicePartProps

export const CascadeListRoot = defineComponent({
  __sectileFormLabelMode: 'labelledby',
  name: 'SectileCascadeListRoot',
  inheritAttrs: false,
  props: {
    nodes: { type: Array as PropType<readonly CascadeListItemDefinition<string>[]>, required: true },
    modelValue: { type: String as PropType<string | null>, default: undefined },
    defaultValue: { type: String as PropType<string | null>, default: null },
    ...highlightProps,
    disabledItems: { type: Array as PropType<readonly string[]>, default: () => [] },
    disabled: { type: Boolean, default: false },
    readonly: { type: Boolean, default: false },
    label: { type: String, default: undefined },
    name: { type: String, default: undefined },
    form: { type: String, default: undefined },
    required: { type: Boolean, default: false },
    textValue: { type: Function as PropType<CascadeListTextValueResolver>, default: undefined },
    policies: { type: Object as PropType<CascadeListPolicies<string>>, default: undefined },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' },
    asChild: { type: Boolean, default: false },
  },
  emits: {
    'update:modelValue': (_value: string | null): boolean => true,
    ...highlightEmits,
  },
  slots: Object as SlotsType<{ default: (props: CascadeListRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, slots }) {
    const flags = useFormControlFlags(props)
    const direction = useHostDirection()
    const root = shallowRef<HTMLElement | null>(null)
    const submission = shallowRef<HTMLSelectElement | null>(null)
    const connection = shallowRef<CascadeListConnection<string>>()
    useControlledStateInvariant('CascadeListRoot', 'modelValue', () => props.modelValue)
    const highlight = useOwnedHighlight('CascadeListRoot', props, (id) => { emit('update:highlightedValue', id) })
    const choice = useCascadeChoiceOwner({
      nodes: () => props.nodes,
      disabledItems: () => props.disabledItems,
      owned: () => props.modelValue,
      initial: props.defaultValue,
      highlight,
      policies: () => props.policies,
    })
    let mounted = false
    const submissionProps = useFormSubmissionProps({ element: submission, capabilities: hiddenSelectSubmissionCapabilities }, props)
    const participation = useCompositeFormControl({
      root,
      focusTarget: root,
      submissions: [{
        element: submission,
        capabilities: hiddenSelectSubmissionCapabilities,
      }],
      reset: () => {
        queueMicrotask(() => {
          if (!mounted) return
          choice.reset()
          connect()
          choice.submit(submission.value)
        })
      },
    })
    provideFormControlOwner()
    const state = computed<CascadeListRootSlotProps>(() => Object.freeze({
      value: choice.value.value,
      valuePath: choice.valuePath.value,
      highlightedValue: choice.state.value.highlighted,
      path: choice.path.value,
      columns: choice.columns.value,
      disabled: flags.value.disabled,
      readonly: flags.value.readonly,
    }))
    const slot = captureCollectionSlot(() => state.value)
    const selectedIDSet = computed<ReadonlySet<string>>(() => new Set(choice.value.value === null ? [] : [choice.value.value]))
    const indicatorPresence = useConditionalPresenceRegistry(selectedIDSet)
    const refresh = (): void => {
      if (connection.value !== undefined) choice.accept(connection.value.getSnapshot().state)
    }
    const connect = (): void => replaceConnection(() => {
      connection.value?.disconnect()
      if (root.value === null) return
      const next = connection.value = createCascadeList({
        root: root.value,
        direction: direction.value,
        nodes: choice.nodes.value,
        disabledItems: choice.disabledItems.value,
        ...(props.policies === undefined ? {} : { policies: props.policies }),
        ...choice.seed(),
        disabled: flags.value.disabled,
        readOnly: flags.value.readonly,
        ...(props.label === undefined ? {} : { label: props.label }),
        onValueChange: (value) => { emit('update:modelValue', value) },
        onHighlightedValueChange: highlight.tell,
        onUpdate: refresh,
      })
      refresh()
      // An item that is rendered later, or that a step changes, registers itself then.
      for (const element of root.value.querySelectorAll<HTMLElement>('[data-sectile-cascade-list-id]')) {
        const id = element.dataset['sectileCascadeListId']
        // The next render takes away the items whose nodes left.
        if (id !== undefined && next.tree.has(id)) next.setItemAttributes(element, id)
      }
    })
    provide<RootContext>(rootKey, {
      state, slot: () => slot.live, item: choice.item,
      label: computed(() => props.label),
      textValue: computed(() => props.textValue ?? ((id: string) => id)),
      disabledItems: choice.disabledIDs,
      branchItems: choice.branchItems,
      indicatorPresence,
      registerColumn: (element, depth, label) => connection.value?.setColumnAttributes(
        element,
        depth === 0 ? null : state.value.path[depth - 1] ?? null,
        label,
      ),
      registerItem: (element, id) => {
        if (connection.value?.tree.has(id) === true) connection.value.setItemAttributes(element, id)
      },
    })
    onMounted(() => { mounted = true; connect(); choice.submit(submission.value) })
    onBeforeUnmount(() => { mounted = false; connection.value?.disconnect() })
    watch([
      choice.tree,
      choice.disabledItems,
      () => flags.value.disabled,
      () => flags.value.readonly,
      () => props.label,
      () => props.policies,
      direction,
    ], ([tree], [previous]) => {
      const left = tree === previous ? undefined : choice.follow(previous, root.value !== null && holdsFocus(root.value))
      connect()
      // Only a node that left takes the value along.
      if (left?.value === true) emit('update:modelValue', null)
      if (left?.highlight === true) highlight.tell(choice.state.value.highlighted)
    })
    watch([() => props.modelValue, () => highlight.held()], () => {
      if (connection.value === undefined) { choice.renew(); return }
      const result = connection.value.syncControlledValues(choice.ownerValues())
      if (!result.ok) throw new TypeError(result.error.message)
      refresh()
    })
    return (): VNodeChild => {
      const visual = h(Primitive, mergeProps(attrs, {
        as: props.as,
        asChild: props.asChild,
        elementRef: (node: unknown) => { root.value = node instanceof HTMLElement ? node : null },
        role: 'group',
        tabindex: -1,
        ...(props.label === undefined ? {} : { 'aria-label': props.label }),
        'aria-disabled': flags.value.disabled ? 'true' : undefined,
        'aria-readonly': flags.value.readonly ? 'true' : undefined,
        'data-scope': 'cascade-list',
        'data-part': 'root',
        dir: direction.value,
        'data-disabled': flags.value.disabled ? '' : undefined,
        'data-readonly': flags.value.readonly ? '' : undefined,
      }, participation.controlProps.value), { default: () => slots['default']?.(slot.live) })
      if (!participation.participating && props.name === undefined && props.form === undefined && !props.required) return visual
      return withSubmission(visual, h('select', {
        ref: (element: unknown) => { submission.value = element instanceof HTMLSelectElement ? element : null },
        ...submissionProps.value,
        value: choice.known() ?? '',
        tabindex: -1,
        'aria-hidden': 'true',
        style: visuallyHiddenInputStyle,
      }, choice.submissionOptions(props.textValue)))
    }
  },
})

export type CascadeListValueChangeHandler = (value: string | null) => void
export type CascadeListHighlightedValueChangeHandler = (value: string | null) => void

export const CascadeListValue = defineComponent({
  name: 'SectileCascadeListValue',
  inheritAttrs: false,
  props: {
    placeholder: { type: String, default: '' },
    separator: { type: String, default: ' / ' },
    ...partProps,
  },
  slots: Object as SlotsType<{ default: (props: CascadeListRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('CascadeListValue')
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as,
      asChild: props.asChild,
      'data-scope': 'cascade-list',
      'data-part': 'value',
      'data-placeholder': root.state.value.valuePath.length === 0 ? '' : undefined,
    }), {
      default: () => slots['default']?.(root.state.value)
        ?? (root.state.value.valuePath.length === 0
          ? props.placeholder
          : root.state.value.valuePath.map(root.textValue.value).join(props.separator)),
    })
  },
})

const cascadeListParts = createCascadeChoiceParts<CascadeListRootSlotProps>({
  scope: 'cascade-list',
  componentName: 'CascadeList',
  itemAttribute: 'data-sectile-cascade-list-id',
  rootKey,
  itemKey,
  itemAttributes: getCascadeListItemAttributes,
})

export const CascadeListColumn = cascadeListParts.Column
export const CascadeListItem = cascadeListParts.Item
export const CascadeListItemIndicator = cascadeListParts.ItemIndicator
export const CascadeListItemChevron = cascadeListParts.ItemChevron

function useRoot(part: string): RootContext {
  const root = inject(rootKey)
  if (root === undefined) throw new TypeError(`${part} must be used inside CascadeListRoot.`)
  return root
}
