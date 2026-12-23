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
  type ListboxController,
  type ListboxEffect,
} from '@sectile/dom/listbox'
import { stableIDElementToken } from '@sectile/dom/identity'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { visuallyHiddenInputStyle } from './input/native-input.js'
import { hiddenSelectSubmissionCapabilities, useCompositeFormControl, useFormSubmissionProps, useFormControlFlags } from './form/control.js'
import { useHostDirection, useHostID, type HostDirection } from './host-provider.js'
import {
  invalidateItemProjection,
  reconcileCollectionState,
  sameIDs,
  type ItemProjection,
} from './internal/collection.js'
import { useControlledStateInvariant } from './internal/controlled-state.js'
import {
  conditionalPresenceProps,
  useConditionalPresenceRegistry,
  type ConditionalPresenceProps,
  type ConditionalPresenceRegistry,
} from './presence/conditional-presence.js'

export type ListboxSelectionMode = 'single' | 'multiple'
export type ListboxValue = string | readonly string[]

export interface ListboxRootProps {
  readonly items: readonly string[]
  /** Rendered window only; omitted means the caller renders the full domain. */
  readonly renderedItems?: readonly string[] | undefined
  readonly selectionMode?: ListboxSelectionMode
  readonly modelValue?: ListboxValue
  readonly defaultValue?: ListboxValue
  readonly disabledItems?: readonly string[]
  readonly disabled?: boolean
  readonly?: boolean
  readonly orientation?: 'horizontal' | 'vertical'
  readonly name?: string
  readonly form?: string
  readonly required?: boolean
  readonly textValue?: (id: string) => string
  /** Escape clears the selection; false lets Escape reach an enclosing popup. Defaults to true. */
  readonly clearOnEscape?: boolean
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

export type ListboxTextValueResolver = NonNullable<ListboxRootProps['textValue']>

export interface ListboxRootSlotProps {
  readonly value: ListboxValue
  readonly highlightedValue: string | null
  readonly disabled: boolean
  readonly: boolean
}

export interface ListboxItemProps {
  readonly value: string
  readonly disabled?: boolean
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
  select(id: string, target: HTMLElement): void
}

interface ListboxItemContext {
  readonly slotProps: ListboxItemSlotProps
}

interface ListboxEmit {
  (event: 'update:modelValue', value: ListboxValue): void;
  (event: 'highlight', value: string | null): void;
  (event: 'activate', value: string): void
}

interface ListboxControllerProps {
  readonly items: readonly string[]
  readonly selectionMode: ListboxSelectionMode
  readonly disabledItems: readonly string[]
  readonly disabled: boolean
  readonly readonly: boolean
  readonly orientation: 'horizontal' | 'vertical'
  readonly direction: HostDirection
  readonly textValue: ((id: string) => string) | undefined
  readonly clearOnEscape: boolean
}

const listboxRootContextKey = Symbol('SectileListboxRoot')
const listboxItemContextKey = Symbol('SectileListboxItem')
const listboxPartProps = {
  as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'span' },
  asChild: { type: Boolean, default: false },
}

export const ListboxRoot = defineComponent({
  __sectileFormLabelMode: 'labelledby',
  name: 'SectileListboxRoot',
  inheritAttrs: false,
  props: {
    items: { type: Array as PropType<readonly string[]>, required: true },
    renderedItems: { type: Array as PropType<readonly string[] | undefined>, default: undefined },
    selectionMode: { type: String as PropType<ListboxSelectionMode>, default: DEFAULT_LISTBOX_SELECTION_MODE },
    modelValue: { type: [String, Array] as PropType<ListboxValue>, default: undefined },
    defaultValue: { type: [String, Array] as PropType<ListboxValue>, default: undefined },
    disabledItems: { type: Array as PropType<readonly string[]>, default: () => [] },
    disabled: { type: Boolean, default: false },
    readonly: { type: Boolean, default: false },
    orientation: { type: String as PropType<'horizontal' | 'vertical'>, default: 'vertical' },
    name: { type: String, default: undefined },
    form: { type: String, default: undefined },
    required: { type: Boolean, default: false },
    textValue: { type: Function as PropType<ListboxTextValueResolver>, default: undefined },
    clearOnEscape: { type: Boolean, default: true },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' },
    asChild: { type: Boolean, default: false },
  },
  emits: {
    'update:modelValue': (_value: ListboxValue): boolean => true,
    highlight: (_value: string | null): boolean => true,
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
    let controllerProps = snapshotListboxControllerProps({
      ...props,
      ...flags.value,
      direction: direction.value,
    })
    const controlled = useControlledStateInvariant('ListboxRoot', 'modelValue', () => props.modelValue)
    const initialValue = Object.freeze([...toIDs(controlled ? props.modelValue : props.defaultValue, props.selectionMode)])
    let disposed = false
    onBeforeUnmount(() => { disposed = true })
    const controller = shallowRef(createController(
      controlled,
      initialValue,
      initialValue[0] ?? firstEnabledItem(controllerProps) ?? null,
      controllerProps,
      emit,
    ))
    const snapshot = shallowRef(controller.value.getSnapshot())
    const selectedIDs = shallowRef<readonly string[]>(snapshot.value.state.selection.selected)
    const selectedIDSet = computed<ReadonlySet<string>>(() => new Set(selectedIDs.value))
    const indicatorPresence = useConditionalPresenceRegistry(selectedIDSet)
    const itemProjection = shallowReactive(new Map<string, true>())
    let currentSelectedSet = new Set(selectedIDs.value)
    let currentSelectionMode = props.selectionMode
    let currentHighlighted = snapshot.value.state.cursor.current
    let disabledItemSet = new Set(controllerProps.disabledItems)
    let itemIndex = new Map(controllerProps.items.map((id, index) => [id, index] as const))
    const renderedItems = computed(() => props.renderedItems === undefined ? undefined : new Set(props.renderedItems))
    const activeDescendantID = (): string | undefined => currentHighlighted === null
      || (renderedItems.value !== undefined && !renderedItems.value.has(currentHighlighted))
      ? undefined : itemID(currentHighlighted)
    const mutableState = shallowReactive({
      value: fromIDs(selectedIDs.value, props.selectionMode),
      highlightedValue: currentHighlighted,
      disabled: controllerProps.disabled,
      readonly: controllerProps.readonly,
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
        const index = itemIndex.get(id)
        if (index === undefined) continue
        const option = element.options.item(index + (props.selectionMode === 'single' ? 1 : 0))
        if (option !== null && option.value === id) option.selected = currentSelectedSet.has(id)
      }
      if (props.selectionMode === 'single') {
        const empty = element.options.item(0)
        if (empty !== null) empty.selected = currentSelectedSet.size === 0
      }
    }
    const publishSnapshot = (
      nextSnapshot: ReturnType<ListboxController<string>['getSnapshot']>,
    ): void => {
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
      snapshot.value = nextSnapshot
      if (selectionOrderChanged) selectedIDs.value = nextSelectedIDs
      if (selectionOrderChanged || selectionModeChanged) {
        mutableState.value = fromIDs(nextSelectedIDs, props.selectionMode)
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
      if (disposed || element === null || id === undefined || element.ownerDocument?.activeElement !== element) return
      element.ownerDocument.getElementById(id)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
    }
    const updateControllerProjection = (nextControllerProps: ListboxControllerProps): void => {
      const nextDisabledItems = new Set(nextControllerProps.disabledItems)
      if (controllerProps.disabled === nextControllerProps.disabled) {
        for (const id of disabledItemSet) if (!nextDisabledItems.has(id)) invalidateItemProjection(itemProjection, id)
        for (const id of nextDisabledItems) if (!disabledItemSet.has(id)) invalidateItemProjection(itemProjection, id)
      } else mutableState.disabled = nextControllerProps.disabled
      mutableState.readonly = nextControllerProps.readonly
      disabledItemSet = nextDisabledItems
      itemIndex = new Map(nextControllerProps.items.map((id, index) => [id, index] as const))
    }
    const submissionProps = useFormSubmissionProps({ element: submissionElement, capabilities: hiddenSelectSubmissionCapabilities }, props)
    const participation = useCompositeFormControl({
      root: rootElement,
      submissions: [{ element: submissionElement, capabilities: hiddenSelectSubmissionCapabilities }],
      reset: () => {
        queueMicrotask(() => {
          if (disposed) return
          const next = controlled
            ? toIDs(props.modelValue, props.selectionMode)
            : initialValue
          const reconciled = reconcileCollectionState(controllerProps.items, next, next[0] ?? null,
            controllerProps.disabledItems, props.selectionMode)
          controller.value = createController(
            controlled,
            reconciled.selected,
            reconciled.current,
            controllerProps,
            emit,
          )
          publishSnapshot(controller.value.getSnapshot())
        })
      },
    })
    const rebuild = (): void => {
      const nextControllerProps = snapshotListboxControllerProps({
        ...props,
        ...flags.value,
        direction: direction.value,
      })
      if (sameListboxControllerProps(controllerProps, nextControllerProps)) return
      const requested = controlled
        ? toIDs(props.modelValue, props.selectionMode)
        : snapshot.value.state.selection.selected
      const reconciled = reconcileCollectionState(
        nextControllerProps.items,
        requested,
        snapshot.value.state.cursor.current,
        nextControllerProps.disabledItems,
        nextControllerProps.selectionMode,
      )
      controller.value = createController(
        controlled,
        reconciled.selected,
        reconciled.current,
        nextControllerProps,
        emit,
      )
      updateControllerProjection(nextControllerProps)
      controllerProps = nextControllerProps
      publishSnapshot(controller.value.getSnapshot())
      if (controlled && !sameIDs(requested, reconciled.selected)) {
        emit('update:modelValue', fromIDs(reconciled.selected, props.selectionMode))
      }
    }
    watch(() => props.modelValue, (value) => {
      if (!controlled || value === undefined) return
      const result = controller.value.syncControlledValues({
        value: toIDs(value, props.selectionMode),
      })
      if (!result.ok) throw new TypeError(result.error.message)
      publishSnapshot(result.value)
    })
    watch(
      [() => props.items, () => props.selectionMode, () => props.disabledItems,
        () => flags.value.disabled, () => flags.value.readonly, () => props.orientation, () => props.textValue, () => props.clearOnEscape, direction],
      rebuild,
    )
    watch(() => props.renderedItems, syncActiveDescendant, { flush: 'post' })
    // For a popup of this package that shows the list again; not part of the public types.
    expose({
      resetHighlight: () => {
        controller.value = createController(controlled, selectedIDs.value,
          selectedIDs.value[0] ?? firstEnabledItem(controllerProps) ?? null, controllerProps, emit)
        publishSnapshot(controller.value.getSnapshot())
      },
    })
    const applyResult = (
      result: ReturnType<ListboxController<string>['handleEvent']>,
      root?: HTMLElement,
    ): boolean => {
      if (!result.ok) return false
      publishSnapshot(result.snapshot)
      applyEffects(result.commands, emit)
      if (root !== undefined) void nextTick(() => root.focus())
      return true
    }
    const select = (id: string, target: HTMLElement): void => {
      const event = props.selectionMode === 'multiple'
        ? { type: 'toggle' as const, id }
        : { type: 'activate' as const, id }
      applyResult(controller.value.handleEvent(event), target.closest('[role="listbox"]') as HTMLElement | undefined)
    }
    const handleKeydown = (event: KeyboardEvent): void => {
      const result = controller.value.handleKeyboardInput(event)
      if (!applyResult(result, event.currentTarget as HTMLElement)) return
      event.preventDefault()
    }
    provide<ListboxRootContext>(listboxRootContextKey, {
      state,
      itemProjection,
      indicatorPresence,
      itemID,
      get itemCount() { return props.renderedItems === undefined ? undefined : props.items.length },
      itemPosition(id) {
        if (props.renderedItems === undefined) return undefined
        // Track domain replacement while reusing its existing canonical index.
        void props.items
        const index = itemIndex.get(id)
        return index === undefined ? undefined : index + 1
      },
      isSelected: (id) => currentSelectedSet.has(id),
      isHighlighted: (id) => currentHighlighted === id,
      isItemDisabled: (id) => disabledItemSet.has(id),
      select,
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
          as: props.as, asChild: props.asChild, onKeydown: handleKeydown,
          elementRef: (element: unknown) => { rootElement.value = element as HTMLElement | null; syncActiveDescendant() },
        },
        participation.controlProps.value,
      ), { default: () => slots['default']?.(state) })
      if (!participation.participating && props.name === undefined && props.form === undefined && !props.required) return root
      const options = props.selectionMode === 'single' ? [h('option', { value: '', selected: currentSelectedSet.size === 0 })] : []
      for (const id of props.items) options.push(h('option', { value: id, selected: currentSelectedSet.has(id) }, id))
      return [root, h('select', {
        ref: submissionElement,
        ...submissionProps.value,
        multiple: props.selectionMode === 'multiple',
        tabindex: -1,
        'aria-hidden': 'true',
        style: visuallyHiddenInputStyle,
      }, options)]
    }
  },
})

export type ListboxValueChangeHandler = (value: ListboxValue) => void
export type ListboxHighlightHandler = (value: string | null) => void
export type ListboxActivateHandler = (value: string) => void

export const ListboxItem = defineComponent({
  name: 'SectileListboxItem',
  inheritAttrs: false,
  props: {
    value: { type: String, required: true },
    disabled: { type: Boolean, default: false },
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
      get disabled() { root.itemProjection.get(props.value); return root.state.disabled || props.disabled || root.isItemDisabled(props.value) },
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
        { id: props.value, disabled: props.disabled },
        { disabled, elementID: root.itemID(props.value) },
      )
    })
    const handleClick = (event: MouseEvent): void => {
      if (!event.defaultPrevented && !slotProps.disabled) {
        root.select(props.value, event.currentTarget as HTMLElement)
      }
    }
    return (): VNodeChild => h(Primitive, mergeProps(
      attrs,
      attributes.value as Record<string, unknown>,
      { as: props.as, asChild: props.asChild, onClick: handleClick,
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

function snapshotListboxControllerProps(
  props: ListboxControllerProps,
): ListboxControllerProps {
  return Object.freeze({
    ...props,
    items: Object.freeze([...props.items]),
    disabledItems: Object.freeze([...props.disabledItems]),
  })
}

function sameListboxControllerProps(
  left: ListboxControllerProps,
  right: ListboxControllerProps,
): boolean {
  return sameIDs(left.items, right.items)
    && sameIDs(left.disabledItems, right.disabledItems)
    && left.selectionMode === right.selectionMode
    && left.disabled === right.disabled
    && left.readonly === right.readonly
    && left.orientation === right.orientation
    && left.direction === right.direction
    && left.textValue === right.textValue
    && left.clearOnEscape === right.clearOnEscape
}

function firstEnabledItem(props: ListboxControllerProps): string | undefined {
  if (props.disabledItems.length === 0) return props.items[0]
  const disabled = new Set(props.disabledItems)
  return props.items.find((id) => !disabled.has(id))
}

function useListboxItemContext(part: string): ListboxItemContext {
  const context = inject<ListboxItemContext>(listboxItemContextKey)
  if (context === undefined) throw new TypeError(`${part} must be used inside ListboxItem.`)
  return context
}

function createController(
  controlled: boolean,
  value: readonly string[],
  highlightedValue: string | null,
  props: ListboxControllerProps,
  emit: ListboxEmit,
): ListboxController<string> {
  const result = createListboxControllerFromItems({
    items: props.items,
    selectionMode: props.selectionMode,
    disabledItems: props.disabledItems,
    disabled: props.disabled,
    readOnly: props.readonly,
    orientation: props.orientation,
    direction: props.direction,
    typeahead: { textValue: props.textValue ?? ((id) => id) },
    clearOnEscape: props.clearOnEscape,
    ...(controlled ? { value } : { defaultValue: value }),
    defaultHighlightedValue: highlightedValue,
    onValueChange: (change) => emit('update:modelValue', fromIDs(change.value, props.selectionMode)),
    onHighlightedValueChange: (change) => emit('highlight', change.value),
  })
  if (!result.ok) throw new TypeError(result.error.message)
  return result.value
}

function applyEffects(effects: readonly ListboxEffect<string>[], emit: ListboxEmit): void {
  for (const effect of effects) {
    if (effect.type === 'dispatch-activation') emit('activate', effect.id)
  }
}

function toIDs(value: ListboxValue | undefined, mode: ListboxSelectionMode): readonly string[] {
  if (value === undefined || value === '') return []
  if (Array.isArray(value)) return mode === 'single' ? value.slice(0, 1) : value
  return [value as string]
}

function fromIDs(value: readonly string[], mode: ListboxSelectionMode): ListboxValue {
  return mode === 'single' ? value[0] ?? '' : value
}
