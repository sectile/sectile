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

export type ToggleGroupSelectionMode = 'single' | 'multiple'

export interface ToggleGroupRootProps extends HighlightProps {
  readonly items: readonly string[]
  readonly modelValue?: readonly string[]
  readonly defaultValue?: readonly string[]
  /** Whether one item can be pressed at a time or several. Defaults to `single`. */
  readonly selectionMode?: ToggleGroupSelectionMode
  readonly deselectable?: boolean
  readonly disabledItems?: readonly string[]
  readonly disabled?: boolean
  readonly?: boolean
  readonly orientation?: 'horizontal' | 'vertical'
  readonly label?: string
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}
export interface ToggleGroupRootSlotProps { readonly value: readonly string[]; readonly highlightedValue: string | null; readonly disabled: boolean; readonly: boolean }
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

export const ToggleGroupRoot = defineComponent({
  name: 'SectileToggleGroupRoot', inheritAttrs: false,
  props: {
    items: { type: Array as PropType<readonly string[]>, required: true },
    modelValue: { type: Array as PropType<readonly string[]>, default: undefined },
    defaultValue: { type: Array as PropType<readonly string[]>, default: () => [] },
    ...highlightProps,
    selectionMode: { type: String as PropType<ToggleGroupSelectionMode>, default: 'single' }, deselectable: { type: Boolean, default: true },
    disabledItems: { type: Array as PropType<readonly string[]>, default: () => [] },
    disabled: { type: Boolean, default: false }, readonly: { type: Boolean, default: false },
    orientation: { type: String as PropType<'horizontal' | 'vertical'>, default: 'horizontal' },
    label: { type: String, default: undefined },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' },
    asChild: { type: Boolean, default: false },
  },
  emits: { 'update:modelValue': (_value: readonly string[]): boolean => true, ...highlightEmits },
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
      owned: () => props.modelValue,
      initial: props.defaultValue,
      configuration: [disabled, readonly, () => props.orientation, () => props.deselectable, direction],
      highlight: useOwnedHighlight('ToggleGroupRoot', props, (id) => { emit('update:highlightedValue', id) }),
      create: ({ controlled, items, disabledItems, selected, highlight, report }) => createToggleGroupController<string>({
        items, disabledItems,
        selectionMode: props.selectionMode, deselectable: props.deselectable,
        disabled: disabled.value, readOnly: readonly.value,
        orientation: props.orientation, direction: direction.value,
        ...(controlled ? { value: selected } : { defaultValue: selected }),
        ...highlight,
        onValueChange: ({ value: next }) => { emit('update:modelValue', report(next)) },
        onHighlightedValueChange: ({ value: next }) => { emit('update:highlightedValue', next) },
      }),
      sync: (controller, value, rest) => controller.syncControlledValues({ ...rest, ...(value === undefined ? {} : { value }) }),
      propose: (selected) => { emit('update:modelValue', selected) },
    })
    const roving = useRovingChoice<ToggleGroupEvent<string>>({
      control, parts,
      press: (id) => ({ type: 'press', id }),
      enter: (id) => ({ type: 'focus', id }),
    })
    const value = computed(() => control.snapshot.value.state.selection.selected)
    const highlighted = computed(() => control.snapshot.value.state.cursor.current)
    provide<RootContext>(rootKey, {
      isPressed: projectItemMembership(() => value.value),
      isHighlighted: projectActiveItem(() => highlighted.value), isTabStop: roving.isTabStop,
      disabled, readonly, disabledItems: control.disabledItems,
      enter: roving.enter, press: roving.press,
    })
    const slotProps = captureCollectionSlot<ToggleGroupRootSlotProps>(() => ({ value: value.value, highlightedValue: highlighted.value, disabled: disabled.value, readonly: readonly.value }))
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

export type ToggleGroupValueChangeHandler = (value: readonly string[]) => void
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
