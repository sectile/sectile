import {
  computed,
  defineComponent,
  h,
  inject,
  mergeProps,
  nextTick,
  onBeforeUnmount,
  provide,
  shallowReactive,
  shallowReadonly,
  shallowRef,
  watch,
  type PropType,
  type SlotsType,
  type VNodeChild,
} from 'vue'
import {
  DEFAULT_LISTBOX_SELECTION_MODE,
  createListboxControllerFromItems,
  getListboxItemAttributes,
  getListboxRootAttributes,
} from '@sectile/dom/listbox'
import type { ListboxEvent } from '@sectile/core/listbox'
import type { TypeaheadRules } from '@sectile/core/typeahead'
import { stableIDElementToken } from '@sectile/dom/identity'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { visuallyHiddenInputStyle } from './input/native-input.js'
import { hiddenSelectSubmissionCapabilities, useCompositeFormControl, useFormSubmissionProps, useFormControlFlags } from './form/control.js'
import { useHostDirection, useHostID } from './host-provider.js'
import { useChoiceControl, useRovingChoice, type ChoiceSnapshot } from './internal/choice-control.js'
import { invalidateItemProjection, sameIDs, type ItemProjection } from './internal/collection.js'
import { useControlledStateInvariant } from './internal/controlled-state.js'
import { focusedElementOf } from './internal/focus.js'
import { highlightEmits, highlightProps, useOwnedHighlight, type HighlightProps } from './internal/highlight.js'
import {
  selectionIDs, selectionValue, selectionValueProp,
  type SelectionMode, type SelectionValue, type TypedInstance, type TypedProps,
} from './internal/selection-value.js'
import { withSubmission } from './internal/template-scope.js'
import { useTypeahead } from './internal/typeahead.js'
import {
  conditionalPresenceProps,
  useConditionalPresenceRegistry,
  type ConditionalPresenceProps,
  type ConditionalPresenceRegistry,
} from './presence/conditional-presence.js'

export type { TypeaheadRules } from '@sectile/core/typeahead'
export type ListboxSelectionMode = SelectionMode
/** The chosen item or null, and a list for a listbox of several choices. */
export type ListboxValue<Mode extends ListboxSelectionMode = ListboxSelectionMode> = SelectionValue<Mode>

export interface ListboxRootProps<Mode extends ListboxSelectionMode = ListboxSelectionMode> extends HighlightProps {
  readonly items: readonly string[]
  /** Rendered window only; omitted means the caller renders the full domain. */
  readonly renderedItems?: readonly string[] | undefined
  /** Whether one item can be chosen or several. Defaults to `single`. */
  readonly selectionMode?: Mode
  readonly modelValue?: ListboxValue<Mode>
  readonly defaultValue?: ListboxValue<Mode>
  readonly disabledItems?: readonly string[]
  readonly disabled?: boolean
  readonly?: boolean
  readonly orientation?: 'horizontal' | 'vertical'
  readonly name?: string
  readonly form?: string
  readonly required?: boolean
  /** The name of an item as a person reads it, by which typed letters find it. Defaults to its ID. */
  readonly textValue?: (id: string) => string
  /** How typed letters are compared with the names, and how long they wait for the next one. */
  readonly typeahead?: TypeaheadRules
  /** Escape clears the selection; false lets Escape reach an enclosing popup. Defaults to true. */
  readonly clearOnEscape?: boolean
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

export type ListboxTextValueResolver = NonNullable<ListboxRootProps['textValue']>

export interface ListboxRootSlotProps<Mode extends ListboxSelectionMode = ListboxSelectionMode> {
  readonly value: ListboxValue<Mode>
  readonly highlightedValue: string | null
  readonly disabled: boolean
  readonly: boolean
}

type ListboxRootEmits<Mode extends ListboxSelectionMode> = {
  'update:modelValue': [value: ListboxValue<Mode>]
  'update:highlightedValue': [value: string | null]
  activate: [value: string]
}

export interface ListboxItemProps {
  readonly value: string
  readonly disabled?: never
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

export interface ListboxItemSlotProps {
  readonly value: string
  readonly selected: boolean
  readonly highlighted: boolean
  readonly disabled: boolean
}

export interface ListboxPartProps {
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

export interface ListboxItemIndicatorProps extends ListboxPartProps, ConditionalPresenceProps {}

interface ListboxRootContext {
  readonly state: ListboxRootSlotProps
  readonly itemProjection: ItemProjection
  readonly indicatorPresence: ConditionalPresenceRegistry
  itemID(id: string): string
  readonly itemCount: number | undefined
  itemPosition(id: string): number | undefined
  isSelected(id: string): boolean
  isHighlighted(id: string): boolean
  isItemDisabled(id: string): boolean
  press(id: string, event: MouseEvent): void
}

interface ListboxItemContext {
  readonly slotProps: ListboxItemSlotProps
}

const listboxRootContextKey = Symbol('SectileListboxRoot')
const listboxItemContextKey = Symbol('SectileListboxItem')
const listboxPartProps = {
  as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'span' },
  asChild: { type: Boolean, default: false },
}

const ListboxRootImplementation = /* @__PURE__ */ defineComponent({
  __sectileFormLabelMode: 'labelledby',
  name: 'SectileListboxRoot',
  inheritAttrs: false,
  props: {
    items: { type: Array as PropType<readonly string[]>, required: true },
    renderedItems: { type: Array as PropType<readonly string[] | undefined>, default: undefined },
    selectionMode: { type: String as PropType<ListboxSelectionMode>, default: DEFAULT_LISTBOX_SELECTION_MODE },
    modelValue: selectionValueProp, defaultValue: selectionValueProp,
    ...highlightProps,
    disabledItems: { type: Array as PropType<readonly string[]>, default: () => [] },
    disabled: { type: Boolean, default: false },
    readonly: { type: Boolean, default: false },
    orientation: { type: String as PropType<'horizontal' | 'vertical'>, default: 'vertical' },
    name: { type: String, default: undefined },
    form: { type: String, default: undefined },
    required: { type: Boolean, default: false },
    textValue: { type: Function as PropType<ListboxTextValueResolver>, default: undefined },
    typeahead: { type: Object as PropType<TypeaheadRules>, default: undefined },
    clearOnEscape: { type: Boolean, default: true },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' },
    asChild: { type: Boolean, default: false },
  },
  emits: {
    'update:modelValue': (_value: ListboxValue): boolean => true,
    ...highlightEmits,
    activate: (_value: string): boolean => true,
  },
  slots: Object as SlotsType<{ default: (props: ListboxRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, expose, slots }) {
    const flags = useFormControlFlags(props)
    const direction = useHostDirection()
    const instanceID = useHostID()
    const itemID = (id: string): string => `sectile-listbox-${instanceID}-option-${stableIDElementToken(id)}`
    const rootElement = shallowRef<HTMLElement | null>(null)
    const submissionElement = shallowRef<HTMLSelectElement | null>(null)
    useControlledStateInvariant('ListboxRoot', 'modelValue', () => props.modelValue)
    let disposed = false
    onBeforeUnmount(() => { disposed = true })
    const typeahead = useTypeahead(props)
    const control = useChoiceControl({
      root: rootElement,
      items: () => props.items,
      disabledItems: () => props.disabledItems,
      multiple: () => props.selectionMode === 'multiple',
      owned: () => props.modelValue === undefined ? undefined : selectionIDs(props.modelValue),
      initial: selectionIDs(props.defaultValue),
      configuration: [() => flags.value.disabled, () => flags.value.readonly, () => props.orientation, () => props.clearOnEscape, direction, typeahead],
      highlight: useOwnedHighlight('ListboxRoot', props, (id) => { emit('update:highlightedValue', id) }),
      create: ({ controlled, items, disabledItems, selected, highlight, report }) => createListboxControllerFromItems({
        items, disabledItems,
        selectionMode: props.selectionMode,
        disabled: flags.value.disabled, readOnly: flags.value.readonly,
        orientation: props.orientation, direction: direction.value, typeahead: typeahead.value,
        clearOnEscape: props.clearOnEscape,
        ...(controlled ? { value: selected } : { defaultValue: selected }),
        ...highlight,
        onValueChange: ({ value }) => { emit('update:modelValue', selectionValue(report(value), props.selectionMode)) },
        onHighlightedValueChange: ({ value }) => { emit('update:highlightedValue', value) },
        onActivate: (id) => { emit('activate', id) },
      }),
      sync: (controller, value, rest) => controller.syncControlledValues({ ...rest, ...(value === undefined ? {} : { value }) }),
      propose: (selected) => { emit('update:modelValue', selectionValue(selected, props.selectionMode)) },
    })
    const roving = useRovingChoice<ListboxEvent<string>>({
      control,
      parts: { item: 'data-listbox-id', root: '[role="listbox"]' },
      press: (id) => ({ type: props.selectionMode === 'multiple' ? 'toggle' : 'activate', id }),
      enter: (id) => ({ type: 'focus', id }),
      leave: 'leave',
      // The list keeps the focus and names its current item.
      focus: (root, mayFocus) => { void nextTick(() => { if (!disposed && mayFocus()) root.focus() }) },
    })
    const selectedIDs = shallowRef<readonly string[]>(control.snapshot.value.state.selection.selected)
    const selectedIDSet = computed<ReadonlySet<string>>(() => new Set(selectedIDs.value))
    const indicatorPresence = useConditionalPresenceRegistry(selectedIDSet)
    const itemProjection = shallowReactive(new Map<string, true>())
    let currentSelectedSet = new Set(selectedIDs.value)
    let currentSelectionMode = props.selectionMode
    let currentHighlighted = control.snapshot.value.state.cursor.current
    let disabledItemSet = control.disabledItems.value
    const itemIndex = computed(() => new Map(control.items.value.map((id, index) => [id, index] as const)))
    const renderedItems = computed(() => props.renderedItems === undefined ? undefined : new Set(props.renderedItems))
    const activeDescendantID = (): string | undefined => currentHighlighted === null
      || (renderedItems.value !== undefined && !renderedItems.value.has(currentHighlighted))
      ? undefined : itemID(currentHighlighted)
    const mutableState = shallowReactive({
      value: selectionValue(selectedIDs.value, props.selectionMode),
      highlightedValue: currentHighlighted,
      disabled: flags.value.disabled,
      readonly: flags.value.readonly,
    })
    const state: ListboxRootSlotProps = shallowReadonly(mutableState)
    const syncActiveDescendant = (): void => {
      if (disposed) return
      const element = rootElement.value
      if (
        element === null
        || typeof element.setAttribute !== 'function'
        || typeof element.removeAttribute !== 'function'
      ) return
      const id = activeDescendantID()
      if (id === undefined) element.removeAttribute('aria-activedescendant')
      else element.setAttribute('aria-activedescendant', id)
    }
    const syncSubmissionSelection = (changedIDs: Iterable<string>): void => {
      const element = submissionElement.value
      if (element === null) return
      for (const id of changedIDs) {
        const index = itemIndex.value.get(id)
        if (index === undefined) continue
        const option = element.options.item(index + (props.selectionMode === 'single' ? 1 : 0))
        if (option !== null && option.value === id) option.selected = currentSelectedSet.has(id)
      }
      if (props.selectionMode === 'single') {
        const empty = element.options.item(0)
        if (empty !== null) empty.selected = currentSelectedSet.size === 0
      }
    }
    const publishSnapshot = (nextSnapshot: ChoiceSnapshot): void => {
      publishAvailability()
      const nextSelectedIDs = nextSnapshot.state.selection.selected
      const previousSelectedIDs = selectedIDs.value
      const selectionReferenceChanged = previousSelectedIDs !== nextSelectedIDs
      let nextSelectedSet = currentSelectedSet
      const changedSelection = new Set<string>()
      let selectionOrderChanged = false
      if (selectionReferenceChanged) {
        nextSelectedSet = new Set(nextSelectedIDs)
        for (const id of currentSelectedSet) if (!nextSelectedSet.has(id)) changedSelection.add(id)
        for (const id of nextSelectedSet) if (!currentSelectedSet.has(id)) changedSelection.add(id)
        selectionOrderChanged = !sameIDs(previousSelectedIDs, nextSelectedIDs)
      }
      const selectionModeChanged = currentSelectionMode !== props.selectionMode
      const previousHighlight = currentHighlighted
      currentSelectedSet = nextSelectedSet
      currentSelectionMode = props.selectionMode
      currentHighlighted = nextSnapshot.state.cursor.current
      if (selectionOrderChanged) selectedIDs.value = nextSelectedIDs
      if (selectionOrderChanged || selectionModeChanged) {
        mutableState.value = selectionValue(nextSelectedIDs, props.selectionMode)
      }
      mutableState.highlightedValue = currentHighlighted
      for (const id of changedSelection) invalidateItemProjection(itemProjection, id)
      if (previousHighlight !== currentHighlighted) {
        invalidateItemProjection(itemProjection, previousHighlight)
        invalidateItemProjection(itemProjection, currentHighlighted)
      }
      syncSubmissionSelection(changedSelection)
      syncActiveDescendant()
      if (previousHighlight !== currentHighlighted) revealActiveDescendant()
    }
    // Focus stays on the root, so the browser does not scroll a new active option into view by itself.
    const revealActiveDescendant = (): void => {
      const element = rootElement.value, id = activeDescendantID()
      if (disposed || element === null || id === undefined || focusedElementOf(element) !== element) return
      ;(element.getRootNode() as Document | ShadowRoot).getElementById(id)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
    }
    const publishAvailability = (): void => {
      const previous = disabledItemSet
      disabledItemSet = control.disabledItems.value
      if (previous !== disabledItemSet && mutableState.disabled === flags.value.disabled) {
        for (const id of previous) if (!disabledItemSet.has(id)) invalidateItemProjection(itemProjection, id)
        for (const id of disabledItemSet) if (!previous.has(id)) invalidateItemProjection(itemProjection, id)
      }
      mutableState.disabled = flags.value.disabled
      mutableState.readonly = flags.value.readonly
    }
    watch(control.snapshot, publishSnapshot, { flush: 'sync' })
    const submissionProps = useFormSubmissionProps({ element: submissionElement, capabilities: hiddenSelectSubmissionCapabilities }, props)
    const participation = useCompositeFormControl({
      root: rootElement,
      submissions: [{ element: submissionElement, capabilities: hiddenSelectSubmissionCapabilities }],
      reset: () => {
        queueMicrotask(() => {
          if (disposed) return
          control.reset()
          // The browser reset the options to those of the first render, which are not the first value any more.
          syncSubmissionSelection(control.items.value)
        })
      },
    })
    watch(() => props.renderedItems, syncActiveDescendant, { flush: 'post' })
    // For a popup of this package that shows the list again; not part of the public types.
    expose({ resetHighlight: control.rest })
    provide<ListboxRootContext>(listboxRootContextKey, {
      state,
      itemProjection,
      indicatorPresence,
      itemID,
      get itemCount() { return props.renderedItems === undefined ? undefined : props.items.length },
      itemPosition(id) {
        if (props.renderedItems === undefined) return undefined
        const index = itemIndex.value.get(id)
        return index === undefined ? undefined : index + 1
      },
      isSelected: (id) => currentSelectedSet.has(id),
      isHighlighted: (id) => currentHighlighted === id,
      isItemDisabled: (id) => disabledItemSet.has(id),
      press: roving.press,
    })
    return (): VNodeChild => {
      const activeID = activeDescendantID()
      const rootAttributes = getListboxRootAttributes({
        ...(typeof attrs['aria-label'] === 'string' ? { label: attrs['aria-label'] } : {}),
        selectionMode: props.selectionMode,
        orientation: props.orientation,
        direction: direction.value,
        disabled: flags.value.disabled,
        readOnly: flags.value.readonly,
        ...(activeID === undefined ? {} : { activeDescendantID: activeID }),
      })
      const root = h(Primitive, mergeProps(
        attrs,
        rootAttributes as Record<string, unknown>,
        {
          as: props.as, asChild: props.asChild, ...roving.listeners,
          elementRef: (element: unknown) => { rootElement.value = element as HTMLElement | null; syncActiveDescendant() },
        },
        participation.controlProps.value,
      ), { default: () => slots['default']?.(state) })
      if (!participation.participating && props.name === undefined && props.form === undefined && !props.required) return root
      const options = props.selectionMode === 'single' ? [h('option', { value: '', selected: currentSelectedSet.size === 0 })] : []
      for (const id of control.items.value) options.push(h('option', { value: id, selected: currentSelectedSet.has(id) }, id))
      return withSubmission(root, h('select', {
        ref: submissionElement,
        ...submissionProps.value,
        multiple: props.selectionMode === 'multiple',
        tabindex: -1,
        'aria-hidden': 'true',
        style: visuallyHiddenInputStyle,
      }, options))
    }
  },
})

type ListboxRootSlots<Mode extends ListboxSelectionMode> = { default: (props: ListboxRootSlotProps<Mode>) => VNodeChild }
type ListboxRootComponent = new <Mode extends ListboxSelectionMode = 'single'>(props: TypedProps<ListboxRootProps<Mode>, ListboxRootEmits<Mode>>) =>
  TypedInstance<ListboxRootProps<Mode>, ListboxRootEmits<Mode>, ListboxRootSlots<Mode>>
export const ListboxRoot: ListboxRootComponent = ListboxRootImplementation as unknown as ListboxRootComponent

export type ListboxValueChangeHandler<Mode extends ListboxSelectionMode = ListboxSelectionMode> = (value: ListboxValue<Mode>) => void
export type ListboxHighlightedValueChangeHandler = (value: string | null) => void
export type ListboxActivateHandler = (value: string) => void

export const ListboxItem = defineComponent({
  name: 'SectileListboxItem',
  inheritAttrs: false,
  props: {
    value: { type: String, required: true },
    disabled: { type: null as unknown as PropType<never> },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' },
    asChild: { type: Boolean, default: false },
  },
  slots: Object as SlotsType<{ default: (props: ListboxItemSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useListboxRootContext('ListboxItem')
    const slotProps: ListboxItemSlotProps = Object.freeze({
      get value() { return props.value },
      get selected() { root.itemProjection.get(props.value); return root.isSelected(props.value) },
      get highlighted() { root.itemProjection.get(props.value); return root.isHighlighted(props.value) },
      get disabled() { root.itemProjection.get(props.value); return root.state.disabled || root.isItemDisabled(props.value) },
    })
    provide<ListboxItemContext>(listboxItemContextKey, { slotProps })
    const attributes = computed(() => {
      const selected = slotProps.selected
      const highlighted = slotProps.highlighted
      const disabled = slotProps.disabled
      return getListboxItemAttributes(
        {
          cursor: { current: highlighted ? props.value : null },
          selection: { has: (id: string) => id === props.value && selected },
        },
        { id: props.value },
        { disabled, elementID: root.itemID(props.value) },
      )
    })
    return (): VNodeChild => h(Primitive, mergeProps(
      attrs,
      attributes.value as Record<string, unknown>,
      { as: props.as, asChild: props.asChild, onClick: (event: MouseEvent) => { root.press(props.value, event) },
        ...(root.itemCount === undefined ? {} : { 'aria-setsize': root.itemCount, 'aria-posinset': root.itemPosition(props.value) }) },
    ), { default: () => slots['default']?.(slotProps) })
  },
})

export const ListboxItemText = defineComponent({
  name: 'SectileListboxItemText',
  inheritAttrs: false,
  props: listboxPartProps,
  slots: Object as SlotsType<{ default: (props: ListboxItemSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const item = useListboxItemContext('ListboxItemText')
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as,
      asChild: props.asChild,
      'data-scope': 'listbox',
      'data-part': 'item-text',
      'data-state': item.slotProps.selected ? 'checked' : 'unchecked',
    }), { default: () => slots['default']?.(item.slotProps) })
  },
})

export const ListboxItemIndicator = defineComponent({
  name: 'SectileListboxItemIndicator',
  inheritAttrs: false,
  props: { ...listboxPartProps, ...conditionalPresenceProps },
  slots: Object as SlotsType<{ default: (props: ListboxItemSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useListboxRootContext('ListboxItemIndicator')
    const item = useListboxItemContext('ListboxItemIndicator')
    return (): VNodeChild => {
      const state = item.slotProps
      return h(Primitive, mergeProps(attrs, {
        as: props.as,
        asChild: props.asChild,
        elementRef: (element: unknown) => root.indicatorPresence.register(state.value, element),
        hidden: !root.indicatorPresence.isPresent(state.value, state.selected, props.forcePresent),
        'aria-hidden': 'true',
        'data-scope': 'listbox',
        'data-part': 'item-indicator',
        'data-state': state.selected ? 'checked' : 'unchecked',
      }), { default: () => slots['default']?.(state) })
    }
  },
})

function useListboxRootContext(part: string): ListboxRootContext {
  const context = inject<ListboxRootContext>(listboxRootContextKey)
  if (context === undefined) throw new TypeError(`${part} must be used inside ListboxRoot.`)
  return context
}

function useListboxItemContext(part: string): ListboxItemContext {
  const context = inject<ListboxItemContext>(listboxItemContextKey)
  if (context === undefined) throw new TypeError(`${part} must be used inside ListboxItem.`)
  return context
}
