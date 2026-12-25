import {
  computed, defineComponent, h, inject, mergeProps, onBeforeUnmount, onMounted, onScopeDispose, provide,
  shallowReactive, shallowRef, watch, type ComputedRef, type PropType, type SlotsType, type VNodeChild,
} from 'vue'
import { tryCreateSequence } from '@sectile/core/sequence'
import {
  createToolbar, getToolbarItemAttributes, getToolbarRootAttributes,
  type ToolbarConnection, type ToolbarPolicies,
} from '@sectile/dom/toolbar'
import { replaceConnection } from '@sectile/dom/connection'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { useHostDirection } from './host-provider.js'
import { keepIDs, reconcileCollectionState } from './internal/collection.js'
import { useControlledStateInvariant } from './internal/controlled-state.js'

export interface ToolbarRootProps { readonly items: readonly string[]; readonly modelValue?: string | null; readonly defaultValue?: string | null; readonly disabledItems?: readonly string[]; readonly disabled?: boolean; readonly orientation?: 'horizontal' | 'vertical'; readonly label?: string; readonly policies?: ToolbarPolicies<string>; readonly as?: PrimitiveAs; readonly asChild?: boolean }
export interface ToolbarRootSlotProps { readonly highlightedValue: string | null; readonly disabled: boolean; readonly orientation: 'horizontal' | 'vertical' }
export interface ToolbarItemProps {
  readonly value: string; readonly disabled?: boolean
  /** Toggle state for a toggle-button item; it projects `aria-pressed` and `data-pressed`. */
  readonly pressed?: boolean | undefined
  readonly as?: PrimitiveAs; readonly asChild?: boolean
}
export interface ToolbarItemSlotProps { readonly value: string; readonly highlighted: boolean; readonly disabled: boolean }
export interface ToolbarPartProps { readonly as?: PrimitiveAs; readonly asChild?: boolean }
interface Context {
  readonly state: ComputedRef<ToolbarRootSlotProps>; readonly disabledItems: ComputedRef<ReadonlySet<string>>
  readonly currentAvailable: ComputedRef<boolean>; readonly firstAvailable: ComputedRef<string | null>
  register(element: HTMLElement, id: string): void
  /** Tells which identity an item disables itself, or null for none. */
  setDisabled(item: symbol, id: string | null): void
}
const key = Symbol('SectileToolbarRoot'); const partProps = { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false } }

export const ToolbarRoot = defineComponent({
  name: 'SectileToolbarRoot', inheritAttrs: false,
  props: {
    items: { type: Array as PropType<readonly string[]>, required: true }, modelValue: { type: String as PropType<string | null>, default: undefined },
    defaultValue: { type: String as PropType<string | null>, default: null }, disabledItems: { type: Array as PropType<readonly string[]>, default: () => [] },
    disabled: { type: Boolean, default: false }, orientation: { type: String as PropType<'horizontal' | 'vertical'>, default: 'horizontal' },
    label: { type: String, default: undefined }, policies: { type: Object as PropType<ToolbarPolicies<string>>, default: undefined },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false },
  },
  emits: { 'update:modelValue': (_value: string | null): boolean => true, invoke: (_value: string): boolean => true },
  slots: Object as SlotsType<{ default: (props: ToolbarRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, slots }) {
    const direction = useHostDirection()
    const root = shallowRef<HTMLElement>(); const connection = shallowRef<ToolbarConnection<string>>()
    const current = shallowRef<string | null>(props.modelValue !== undefined ? props.modelValue : props.defaultValue)
    const controlled = useControlledStateInvariant('ToolbarRoot', 'modelValue', () => props.modelValue)
    const state = computed<ToolbarRootSlotProps>(() => ({ highlightedValue: props.modelValue !== undefined ? props.modelValue : current.value, disabled: props.disabled, orientation: props.orientation }))
    // Items say themselves that they are disabled, as one does while its action cannot run.
    const itemsDisabled = shallowReactive(new Map<symbol, string>())
    const items = computed<readonly string[]>((previous) => keepIDs(previous, props.items))
    const disabledList = computed<readonly string[]>((previous) => {
      const disabled = new Set([...props.disabledItems, ...itemsDisabled.values()])
      return keepIDs(previous, items.value.filter((id) => disabled.has(id)))
    })
    const disabledItems = computed<ReadonlySet<string>>(() => new Set(disabledList.value))
    // One sequence index per items identity keeps current membership O(1).
    const order = computed(() => { const result = tryCreateSequence(items.value); return result.ok ? result.value : undefined })
    const firstAvailable = computed(() => {
      if (props.disabled) return null
      for (const id of items.value) if (!disabledItems.value.has(id)) return id
      return null
    })
    // A boolean keeps the fallback independent of ordinary highlight movement.
    const currentAvailable = computed(() => {
      const value = state.value.highlightedValue
      return value !== null && !props.disabled && order.value?.contains(value) === true && !disabledItems.value.has(value)
    })
    const refresh = (): void => { if (connection.value !== undefined) current.value = connection.value.getSnapshot().state.cursor.current }
    /** An action that cannot run for a moment keeps the highlight, which only an item that left passes on. */
    const keptHighlight = (requested: string | null): string | null => requested !== null && order.value?.contains(requested) === true
      ? requested
      : reconcileCollectionState(items.value, [], requested, disabledList.value, 'single', { preserveNullCurrent: true }).current
    const connect = (): void => replaceConnection(() => {
      connection.value?.disconnect(); if (root.value === undefined) return
      const requested = controlled ? props.modelValue as string | null : current.value
      const highlighted = keptHighlight(requested)
      current.value = highlighted
      if (controlled && requested !== highlighted) emit('update:modelValue', highlighted)
      const next = connection.value = createToolbar({
        root: root.value, items: items.value, disabledItems: disabledList.value,
        ...(props.policies === undefined ? {} : { policies: props.policies }),
        ...(controlled ? { highlightedValue: highlighted } : { defaultHighlightedValue: highlighted }),
        disabled: props.disabled, orientation: props.orientation, direction: direction.value, ...(props.label === undefined ? {} : { label: props.label }),
        onHighlightedValueChange: (value) => { current.value = value; emit('update:modelValue', value) },
        onInvoke: (value) => emit('invoke', value), onUpdate: refresh,
      })
      for (const element of root.value.querySelectorAll<HTMLElement>('[data-sectile-toolbar-id]')) {
        const id = element.dataset['sectileToolbarId']
        if (id !== undefined) next.setItemAttributes(element, id)
      }
    })
    provide<Context>(key, {
      state, disabledItems, currentAvailable, firstAvailable,
      register: (element, id) => { connection.value?.setItemAttributes(element, id) },
      setDisabled: (item, id) => { if (id === null) itemsDisabled.delete(item); else itemsDisabled.set(item, id) },
    })
    let mounted = false
    onMounted(() => { mounted = true; connect() }); onBeforeUnmount(() => connection.value?.disconnect())
    watch([items, disabledList, () => props.disabled, () => props.orientation, () => props.label, () => props.policies, direction], () => { if (mounted) connect() })
    watch(() => props.modelValue, (value) => {
      if (!controlled || value === undefined || connection.value === undefined) return
      const result = connection.value.syncControlledValue(value); if (!result.ok) throw new TypeError(result.error.message)
      refresh()
    })
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, elementRef: (node: unknown) => { root.value = node instanceof HTMLElement ? node : undefined },
      ...getToolbarRootAttributes({ orientation: props.orientation, direction: direction.value, disabled: props.disabled, ...(props.label === undefined ? {} : { label: props.label }) }),
      'data-scope': 'toolbar', 'data-part': 'root', 'data-orientation': props.orientation,
    }), { default: () => slots['default']?.(state.value) })
  },
})

export type ToolbarValueChangeHandler = (value: string | null) => void
export type ToolbarInvokeHandler = (value: string) => void

export const ToolbarItem = defineComponent({
  name: 'SectileToolbarItem', inheritAttrs: false,
  props: { value: { type: String, required: true }, disabled: { type: Boolean, default: false }, pressed: { type: Boolean, default: undefined }, as:{ type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' }, asChild: { type: Boolean, default: false } },
  slots: Object as SlotsType<{ default: (props: ToolbarItemSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot(), item = Symbol('ToolbarItem')
    const state = computed<ToolbarItemSlotProps>(() => ({
      value: props.value, highlighted: root.state.value.highlightedValue === props.value,
      disabled: root.state.value.disabled || props.disabled || root.disabledItems.value.has(props.value),
    }))
    watch(() => props.disabled ? props.value : null, (id) => { root.setDisabled(item, id) }, { immediate: true, flush: 'sync' })
    onScopeDispose(() => { root.setDisabled(item, null) })
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, type: props.as === 'button' ? 'button' : undefined,
      elementRef: (node: unknown) => { if (node instanceof HTMLElement) root.register(node, props.value) },
      disabled: state.value.disabled && props.as === 'button' ? true : undefined,
      ...getToolbarItemAttributes({
        disabled: state.value.disabled, current: state.value.highlighted,
        currentAvailable: root.currentAvailable.value, first: root.firstAvailable.value === props.value, pressed: props.pressed,
      }),
      'data-sectile-toolbar-id': props.value, 'data-scope': 'toolbar', 'data-part': 'item', 'data-highlighted': state.value.highlighted ? '' : undefined,
      'data-pressed': props.pressed ? '' : undefined,
    }), { default: () => slots['default']?.(state.value) })
  },
})

export const ToolbarSeparator = defineComponent({
  name: 'SectileToolbarSeparator', inheritAttrs: false, props: partProps,
  setup(props, { attrs }) { const root = useRoot(); return (): VNodeChild => h(Primitive, mergeProps(attrs, { as: props.as, asChild: props.asChild, role: 'separator', 'aria-orientation': root.state.value.orientation === 'horizontal' ? 'vertical' : 'horizontal', 'data-scope': 'toolbar', 'data-part': 'separator' })) },
})

function useRoot(): Context { const root = inject<Context>(key); if (root === undefined) throw new TypeError('Toolbar parts must be used inside ToolbarRoot.'); return root }
