import {
  computed, defineComponent, h, inject, mergeProps, provide, shallowRef,
  type ComputedRef, type PropType, type SlotsType, type VNodeChild,
} from 'vue'
import { createToggleGroupController, getToggleGroupItemAttributes, getToggleGroupRootAttributes } from '@sectile/dom/toggle-group'
import type { ToggleGroupEvent } from '@sectile/core/toggle-group'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { useHostDirection } from './host-provider.js'
import { useChoiceControl, useRovingChoice } from './internal/choice-control.js'
import { captureCollectionSlot, projectActiveItem, projectItemMembership } from './internal/collection.js'
import { useControlledStateInvariant } from './internal/controlled-state.js'
import { highlightEmits, highlightProps, useOwnedHighlight, type HighlightProps } from './internal/highlight.js'
import {
  selectionIDs, selectionValue, selectionValueProp,
  type SelectionMode, type SelectionValue, type TypedInstance, type TypedProps,
} from './internal/selection-value.js'

export type ToggleGroupSelectionMode = SelectionMode
/** The pressed item or null, and a list for a group of several pressed items. */
export type ToggleGroupValue<Mode extends ToggleGroupSelectionMode = ToggleGroupSelectionMode> = SelectionValue<Mode>

export interface ToggleGroupRootProps<Mode extends ToggleGroupSelectionMode = ToggleGroupSelectionMode> extends HighlightProps {
  readonly items: readonly string[]
  readonly modelValue?: ToggleGroupValue<Mode>
  readonly defaultValue?: ToggleGroupValue<Mode>
  /** Whether one item can be pressed at a time or several. Defaults to `single`. */
  readonly selectionMode?: Mode
  readonly deselectable?: boolean
  readonly disabledItems?: readonly string[]
  readonly disabled?: boolean
  readonly?: boolean
  readonly orientation?: 'horizontal' | 'vertical'
  readonly label?: string
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}
export interface ToggleGroupRootSlotProps<Mode extends ToggleGroupSelectionMode = ToggleGroupSelectionMode> {
  readonly value: ToggleGroupValue<Mode>; readonly highlightedValue: string | null; readonly disabled: boolean; readonly: boolean
}
type ToggleGroupRootEmits<Mode extends ToggleGroupSelectionMode> = {
  'update:modelValue': [value: ToggleGroupValue<Mode>]; 'update:highlightedValue': [value: string | null]
}
/** An item is disabled through `disabledItems` of the root, which the arrow keys follow as well. */
export interface ToggleGroupItemProps { readonly value: string; readonly disabled?: never; readonly as?: PrimitiveAs; readonly asChild?: boolean }
export interface ToggleGroupItemSlotProps { readonly value: string; readonly pressed: boolean; readonly highlighted: boolean; readonly disabled: boolean; readonly: boolean }

interface RootContext {
  isPressed(id: string): boolean
  isHighlighted(id: string): boolean
  isTabStop(id: string): boolean
  readonly disabled: ComputedRef<boolean>
  readonly readonly: ComputedRef<boolean>
  readonly disabledItems: ComputedRef<ReadonlySet<string>>
  enter(value: string): void
  press(value: string, event: MouseEvent): void
}
const rootKey = Symbol('SectileToggleGroupRoot')
const parts = Object.freeze({ item: 'data-toggle-group-id', root: '[data-scope="toggle-group"][data-part="root"]' } as const)

const ToggleGroupRootImplementation = /* @__PURE__ */ defineComponent({
  name: 'SectileToggleGroupRoot', inheritAttrs: false,
  props: {
    items: { type: Array as PropType<readonly string[]>, required: true },
    modelValue: selectionValueProp, defaultValue: selectionValueProp,
    ...highlightProps,
    selectionMode: { type: String as PropType<ToggleGroupSelectionMode>, default: 'single' }, deselectable: { type: Boolean, default: true },
    disabledItems: { type: Array as PropType<readonly string[]>, default: () => [] },
    disabled: { type: Boolean, default: false }, readonly: { type: Boolean, default: false },
    orientation: { type: String as PropType<'horizontal' | 'vertical'>, default: 'horizontal' },
    label: { type: String, default: undefined },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' },
    asChild: { type: Boolean, default: false },
  },
  emits: { 'update:modelValue': (_value: ToggleGroupValue): boolean => true, ...highlightEmits },
  slots: Object as SlotsType<{ default: (props: ToggleGroupRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, slots }) {
    const disabled = computed(() => props.disabled)
    const readonly = computed(() => props.readonly)
    const direction = useHostDirection()
    const rootElement = shallowRef<HTMLElement | null>(null)
    useControlledStateInvariant('ToggleGroupRoot', 'modelValue', () => props.modelValue)
    const control = useChoiceControl({
      root: rootElement,
      items: () => props.items,
      disabledItems: () => props.disabledItems,
      multiple: () => props.selectionMode === 'multiple',
      owned: () => props.modelValue === undefined ? undefined : selectionIDs(props.modelValue),
      initial: selectionIDs(props.defaultValue),
      configuration: [disabled, readonly, () => props.orientation, () => props.deselectable, direction],
      highlight: useOwnedHighlight('ToggleGroupRoot', props, (id) => { emit('update:highlightedValue', id) }),
      create: ({ controlled, items, disabledItems, selected, highlight, report }) => createToggleGroupController<string>({
        items, disabledItems,
        selectionMode: props.selectionMode, deselectable: props.deselectable,
        disabled: disabled.value, readOnly: readonly.value,
        orientation: props.orientation, direction: direction.value,
        ...(controlled ? { value: selected } : { defaultValue: selected }),
        ...highlight,
        onValueChange: ({ value: next }) => { emit('update:modelValue', selectionValue(report(next), props.selectionMode)) },
        onHighlightedValueChange: ({ value: next }) => { emit('update:highlightedValue', next) },
      }),
      sync: (controller, value, rest) => controller.syncControlledValues({ ...rest, ...(value === undefined ? {} : { value }) }),
      propose: (selected) => { emit('update:modelValue', selectionValue(selected, props.selectionMode)) },
    })
    const roving = useRovingChoice<ToggleGroupEvent<string>>({
      control, parts,
      press: (id) => ({ type: 'press', id }),
      enter: (id) => ({ type: 'focus', id }),
    })
    const pressed = computed(() => control.snapshot.value.state.selection.selected)
    const highlighted = computed(() => control.snapshot.value.state.cursor.current)
    provide<RootContext>(rootKey, {
      isPressed: projectItemMembership(() => pressed.value),
      isHighlighted: projectActiveItem(() => highlighted.value), isTabStop: roving.isTabStop,
      disabled, readonly, disabledItems: control.disabledItems,
      enter: roving.enter, press: roving.press,
    })
    const slotProps = captureCollectionSlot<ToggleGroupRootSlotProps>(() => ({ value: selectionValue(pressed.value, props.selectionMode), highlightedValue: highlighted.value, disabled: disabled.value, readonly: readonly.value }))
    return (): VNodeChild => h(Primitive, mergeProps(attrs, getToggleGroupRootAttributes({
      orientation: props.orientation, direction: direction.value, ...(props.label === undefined ? {} : { label: props.label }),
      disabled: disabled.value, readOnly: readonly.value,
    }) as Record<string, unknown>, {
      as: props.as, asChild: props.asChild,
      elementRef: (element: unknown) => { rootElement.value = element as HTMLElement | null },
      ...roving.listeners,
    }), { default: () => slots['default']?.(slotProps.live) })
  },
})

type ToggleGroupRootSlots<Mode extends ToggleGroupSelectionMode> = { default: (props: ToggleGroupRootSlotProps<Mode>) => VNodeChild }
type ToggleGroupRootComponent = new <Mode extends ToggleGroupSelectionMode = 'single'>(props: TypedProps<ToggleGroupRootProps<Mode>, ToggleGroupRootEmits<Mode>>) =>
  TypedInstance<ToggleGroupRootProps<Mode>, ToggleGroupRootEmits<Mode>, ToggleGroupRootSlots<Mode>>
export const ToggleGroupRoot: ToggleGroupRootComponent = ToggleGroupRootImplementation as unknown as ToggleGroupRootComponent

export type ToggleGroupValueChangeHandler<Mode extends ToggleGroupSelectionMode = ToggleGroupSelectionMode> = (value: ToggleGroupValue<Mode>) => void
export type ToggleGroupHighlightedValueChangeHandler = (value: string | null) => void

export const ToggleGroupItem = defineComponent({
  name: 'SectileToggleGroupItem', inheritAttrs: false,
  props: {
    value: { type: String, required: true }, disabled: { type: null as unknown as PropType<never> },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' }, asChild: { type: Boolean, default: false },
  },
  slots: Object as SlotsType<{ default: (props: ToggleGroupItemSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot()
    const state = computed<ToggleGroupItemSlotProps>(() => ({
      value: props.value, pressed: root.isPressed(props.value), highlighted: root.isHighlighted(props.value),
      disabled: root.disabled.value || root.disabledItems.value.has(props.value), readonly: root.readonly.value,
    }))
    return (): VNodeChild => h(Primitive, mergeProps(attrs, getToggleGroupItemAttributes({ id: props.value, pressed: state.value.pressed, highlighted: state.value.highlighted, tabStop: root.isTabStop(props.value), disabled: state.value.disabled }) as Record<string, unknown>, {
      as: props.as, asChild: props.asChild,
      onFocus: () => { root.enter(props.value) },
      onClick: (event: MouseEvent) => { root.press(props.value, event) },
    }), { default: () => slots['default']?.(state.value) })
  },
})

function useRoot(): RootContext {
  const root = inject<RootContext>(rootKey)
  if (root === undefined) throw new TypeError('ToggleGroupItem must be used inside ToggleGroupRoot.')
  return root
}
