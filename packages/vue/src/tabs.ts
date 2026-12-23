import {
  computed, defineComponent, h, mergeProps, onBeforeUnmount, provide, shallowRef, watch,
  type PropType, type SlotsType, type VNodeChild,
} from 'vue'
import {
  getTabsContentAttributes,
  getTabsListAttributes,
  getTabsRootAttributes,
  getTabsTriggerAttributes,
} from '@sectile/dom/tabs'
import { stableIDToken } from '@sectile/dom/identity'
import { tryCreateSequence } from '@sectile/core/sequence'
import { createListboxController, type ListboxController, type ListboxEffect } from '@sectile/dom/listbox'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { usePartContract } from './internal/part-contract.js'
import {
  tabsRootContextKey,
  createTabsIDCache,
  useTabsRootContext,
  type TabsRootContext,
} from './internal/tabs-context.js'
import { useHostDirection, useHostID } from './host-provider.js'
import { reconcileCollectionState, sameIDs } from './internal/collection.js'
import { useControlledStateInvariant } from './internal/controlled-state.js'
import { useNextTickTask } from './internal/scheduled-task.js'
import {
  conditionalPresenceProps,
  useConditionalPresence,
  type ConditionalPresenceProps,
} from './presence/conditional-presence.js'

export type TabsActivationMode = 'automatic' | 'manual'
export interface TabsRootProps {
  readonly items: readonly string[]
  readonly modelValue?: string
  readonly defaultValue?: string
  readonly disabledItems?: readonly string[]
  readonly disabled?: boolean
  readonly?: boolean
  readonly orientation?: 'horizontal' | 'vertical'
  readonly activationMode?: TabsActivationMode
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}
export interface TabsRootSlotProps { readonly value: string; readonly highlightedValue: string | null; readonly disabled: boolean; readonly: boolean }
export interface TabsListProps { readonly label?: string; readonly as?: PrimitiveAs; readonly asChild?: boolean }
export interface TabsTriggerProps { readonly value: string; readonly disabled?: boolean; readonly as?: PrimitiveAs; readonly asChild?: boolean }
export interface TabsTriggerSlotProps { readonly value: string; readonly selected: boolean; readonly highlighted: boolean; readonly disabled: boolean; readonly position: number; readonly count: number }
export interface TabsContentProps extends ConditionalPresenceProps { readonly value: string; readonly as?: PrimitiveAs; readonly asChild?: boolean }
/** `present` stays true through an exit transition, so content can unmount once it ends. */
export interface TabsContentSlotProps { readonly value: string; readonly selected: boolean; readonly present: boolean }
export interface TabsIndicatorProps { readonly as?: PrimitiveAs; readonly asChild?: boolean }

export const TabsRoot = defineComponent({
  name: 'SectileTabsRoot',
  inheritAttrs: false,
  props: {
    items: { type: Array as PropType<readonly string[]>, required: true },
    modelValue: { type: String, default: undefined },
    defaultValue: { type: String, default: '' },
    disabledItems: { type: Array as PropType<readonly string[]>, default: () => [] },
    disabled: { type: Boolean, default: false },
    readonly: { type: Boolean, default: false },
    orientation: { type: String as PropType<'horizontal' | 'vertical'>, default: 'horizontal' },
    activationMode: { type: String as PropType<TabsActivationMode>, default: 'automatic' },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' },
    asChild: { type: Boolean, default: false },
  },
  emits: {
    'update:modelValue': (_value: string): boolean => true,
    highlight: (_value: string | null): boolean => true,
    activate: (_value: string): boolean => true,
  },
  slots: Object as SlotsType<{ default: (props: TabsRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, slots }) {
    const controlled = useControlledStateInvariant('TabsRoot', 'modelValue', () => props.modelValue)
    const instanceID = useHostID()
    const direction = useHostDirection()
    const rootElement = shallowRef<HTMLElement | null>(null)
    // A wrapper that builds its props in each render passes equal arrays; only a changed list makes a new collection.
    const items = computed<readonly string[]>((previous) => stableList(previous, props.items))
    const disabledList = computed<readonly string[]>((previous) => stableList(previous, props.disabledItems))
    const domain = computed(() => {
      const result = tryCreateSequence(items.value)
      if (!result.ok) throw new TypeError(result.error.message)
      return result.value
    })
    const identities = createTabsIDCache(instanceID, () => domain.value)
    const disabledItems = computed<ReadonlySet<string>>(() => new Set(disabledList.value))
    // The trigger of a tab this instance no longer has, recognised by the IDs this instance gave it.
    const removedTrigger = (trigger: HTMLElement): boolean => {
      const token = trigger.dataset['tabsId'] ?? '', id = token.slice(2)
      return stableIDToken(id) === token && identities.get(id).trigger === trigger.id && !domain.value.contains(id)
    }
    let alive = true, deliveringFocus = false, pendingFocusRoot: HTMLElement | null = null, departedFocus: Element | null = null
    const focusTask = useNextTickTask(() => {
      const root = pendingFocusRoot, departed = departedFocus; pendingFocusRoot = null; departedFocus = null
      if (!alive || props.disabled || root === null || !root.isConnected) return
      // Recovery moves focus only when the change took it from the element that held it.
      if (departed !== null && !focusLost(departed, removedTrigger)) return
      const state = controller.value.getSnapshot().state
      deliveringFocus = true
      // A recovered focus lands on the selected tab, so automatic activation never selects another one.
      try { focusTrigger(root, departed === null ? state.cursor.current : state.selection.selected[0] ?? state.cursor.current) }
      finally { deliveringFocus = false }
    })
    const scheduleFocus = (root: HTMLElement | null | undefined, departed: Element | null = null): void => {
      if (!alive || root == null) return
      pendingFocusRoot = root; departedFocus = departed; focusTask.schedule()
    }
    onBeforeUnmount(() => { alive = false; pendingFocusRoot = null; departedFocus = null; rootElement.value = null; focusTask.cancel(); identities.dispose() })
    const followsFocus = (): boolean => props.activationMode === 'automatic' && !props.readonly
    const makeController = (value: string, highlightedValue = value || null): ListboxController<string> => {
      const selected = value === '' ? [] : [value]
      const result = createListboxController({
        domain: domain.value,
        selectionMode: 'single',
        disabledItems: disabledList.value,
        disabled: props.disabled,
        readOnly: props.readonly,
        orientation: props.orientation,
        direction: direction.value,
        clearOnEscape: false,
        policies: { selectionFollowsFocus: followsFocus() },
        ...(controlled ? { value: selected } : { defaultValue: selected }),
        defaultHighlightedValue: highlightedValue ?? items.value.find((id) => !disabledItems.value.has(id)) ?? null,
        onValueChange: ({ value: next }) => emit('update:modelValue', next[0] ?? ''),
        onHighlightedValueChange: ({ value: next }) => emit('highlight', next),
      })
      if (!result.ok) throw new TypeError(result.error.message)
      return result.value
    }
    const initial = controlled ? props.modelValue as string : props.defaultValue || items.value.find((id) => !disabledItems.value.has(id)) || ''
    const controller = shallowRef(makeController(initial))
    const snapshot = shallowRef(controller.value.getSnapshot())
    const rebuild = (): void => {
      // A navigation that has yet to move focus keeps it; the tab the rebuilt cursor rests on receives it.
      const navigating = pendingFocusRoot !== null && departedFocus === null
      // Runs before the tabs render again, so focus is still where the reader left it, unless an earlier change took it.
      const departed = navigating ? null : focusWithin(rootElement.value) ?? departedFocus
      if (!navigating) { pendingFocusRoot = null; departedFocus = null; focusTask.cancel() }
      const requested = controlled ? props.modelValue as string : snapshot.value.state.selection.selected[0] ?? ''
      const reconciled = reconcileCollectionState(
        items.value,
        requested === '' ? [] : [requested],
        snapshot.value.state.cursor.current,
        disabledList.value,
        'single',
      )
      const current = reconciled.selected[0] ?? reconciled.current ?? ''
      controller.value = makeController(current, reconciled.current)
      snapshot.value = controller.value.getSnapshot()
      identities.reconcile()
      // A removed tab, or content beside it such as a close button, takes focus with it; the selected tab receives it.
      if (departed !== null) scheduleFocus(rootElement.value, departed)
      if (controlled && current !== requested) emit('update:modelValue', current)
    }
    watch(() => props.modelValue, (next) => {
      if (!controlled || next === undefined) return
      const result = controller.value.syncControlledValues({ value: next === '' ? [] : [next] })
      if (!result.ok) throw new TypeError(result.error.message)
      snapshot.value = result.value
    })
    watch([items, disabledList, () => props.disabled, () => props.readonly, () => props.orientation, () => props.activationMode, direction], rebuild)
    const value = computed(() => snapshot.value.state.selection.selected[0] ?? '')
    watch(value, (_next, previous) => {
      // A navigation that has yet to move focus already gives it to a tab.
      if (pendingFocusRoot !== null && departedFocus === null) return
      // Runs before the panels render again: a selection made from inside the panel it hides takes focus with it.
      const departed = focusInPanel(rootElement.value, previous === '' ? null : identities.get(previous).content)
      if (departed !== null) scheduleFocus(rootElement.value, departed)
    })
    const highlighted = computed(() => snapshot.value.state.cursor.current)
    const disabled = computed(() => props.disabled)
    const readonly = computed(() => props.readonly)
    const orientation = computed(() => props.orientation)
    const apply = (result: ReturnType<ListboxController<string>['handleEvent']>, root?: HTMLElement): boolean => {
      if (!alive || !result.ok) return false
      snapshot.value = result.snapshot
      applyEffects(result.commands, emit)
      scheduleFocus(root)
      return true
    }
    const activateTarget = (target: string): boolean => {
      if (!alive) return false
      if (!apply(controller.value.handleEvent({ type: 'focus', id: target }))) return false
      if (!apply(controller.value.handleEvent({ type: 'activate', id: target }))) return false
      scheduleFocus(rootElement.value)
      return true
    }
    const part = usePartContract('tabs', 'root')
    provide<TabsRootContext>(tabsRootContextKey, {
      value, highlighted, disabled, readonly, orientation, direction, disabledItems, domain,
      items, partContract: part, ids: identities.get,
      select: (id, target) => { if (alive) apply(controller.value.handleEvent({ type: 'activate', id }), target.closest<HTMLElement>('[role="tablist"]') ?? undefined) },
      focus: (id) => {
        if (alive && (highlighted.value !== id || followsFocus() && value.value !== id && !deliveringFocus)) {
          apply(controller.value.handleEvent({ type: 'focus', id }))
        }
      },
      keydown: (event) => {
        if (!alive || event.defaultPrevented || event.isComposing) return
        const target = (event.target as Element | null)?.closest<HTMLElement>('[data-tabs-id]')
        if (!target || target.closest('[role="tablist"]') !== event.currentTarget || target.getAttribute('aria-disabled') === 'true') return
        if (!apply(controller.value.handleKeyboardInput(event), event.currentTarget as HTMLElement)) return
        event.preventDefault()
      },
      activateTarget,
    })
    const slotProps = computed<TabsRootSlotProps>(() => ({ value: value.value, highlightedValue: highlighted.value, disabled: props.disabled, readonly: props.readonly }))
    return (): VNodeChild => h(Primitive, mergeProps(attrs, getTabsRootAttributes(), {
      as: props.as,
      asChild: props.asChild,
      elementRef: (element: unknown) => { rootElement.value = alive ? element as HTMLElement | null : null },
      'data-scope': part.scope,
    }), {
      default: () => slots['default']?.(slotProps.value),
    })
  },
})

export type TabsValueChangeHandler = (value: string) => void
export type TabsHighlightHandler = (value: string | null) => void
export type TabsActivateHandler = (value: string) => void

export const TabsList = defineComponent({
  name: 'SectileTabsList',
  inheritAttrs: false,
  props: {
    label: { type: String, default: undefined },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' },
    asChild: { type: Boolean, default: false },
  },
  slots: Object as SlotsType<{ default: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useTabsRootContext('TabsList')
    const part = { scope: root.partContract.scope, part: root.partContract.parts['list'] ?? 'list' }
    const attributes = computed(() => getTabsListAttributes({
      orientation: root.orientation.value,
      direction: root.direction.value,
      ...(props.label === undefined ? {} : { label: props.label }),
      disabled: root.disabled.value,
      readOnly: root.readonly.value,
    }))
    return (): VNodeChild => h(Primitive, mergeProps(attrs, attributes.value as Record<string, unknown>, { as: props.as, asChild: props.asChild, 'data-scope': part.scope, onKeydown: root.keydown }), slots)
  },
})

export const TabsTrigger = defineComponent({
  name: 'SectileTabsTrigger',
  inheritAttrs: false,
  props: {
    value: { type: String, required: true },
    disabled: { type: Boolean, default: false },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' },
    asChild: { type: Boolean, default: false },
  },
  slots: Object as SlotsType<{ default: (props: TabsTriggerSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useTabsRootContext('TabsTrigger')
    const part = { scope: root.partContract.scope, part: root.partContract.parts['trigger'] ?? 'trigger' }
    const state = computed<TabsTriggerSlotProps>(() => ({
      value: props.value,
      position: (root.domain.value.indexOf(props.value) ?? -1) + 1, count: root.domain.value.size,
      selected: root.value.value === props.value,
      highlighted: root.highlighted.value === props.value,
      disabled: root.disabled.value || props.disabled || root.disabledItems.value.has(props.value),
    }))
    const attributes = computed(() => {
      const ids = root.ids(props.value)
      return getTabsTriggerAttributes({ id: props.value, selected: state.value.selected, highlighted: state.value.highlighted, disabled: state.value.disabled, triggerID: ids.trigger, panelID: ids.content })
    })
    const handleFocus = (event: FocusEvent): void => {
      if (!state.value.disabled && (event.currentTarget as Element | null)?.matches(':focus')) root.focus(props.value)
    }
    return (): VNodeChild => h(Primitive, mergeProps(attrs, attributes.value as Record<string, unknown>, {
      as: props.as, asChild: props.asChild,
      'data-scope': part.scope,
      'data-part': part.part,
      onFocus: handleFocus,
      onClick: (event: MouseEvent) => {
        if (!event.defaultPrevented && !state.value.disabled) root.select(props.value, event.currentTarget as HTMLElement)
      },
    }), { default: () => slots['default']?.(state.value) })
  },
})

export const TabsContent = defineComponent({
  name: 'SectileTabsContent',
  inheritAttrs: false,
  props: {
    value: { type: String, required: true },
    ...conditionalPresenceProps,
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' },
    asChild: { type: Boolean, default: false },
  },
  slots: Object as SlotsType<{ default: (props: TabsContentSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useTabsRootContext('TabsContent')
    const part = { scope: root.partContract.scope, part: root.partContract.parts['content'] ?? 'content' }
    const selected = computed(() => root.value.value === props.value)
    const forcePresent = computed(() => props.forcePresent)
    const presence = useConditionalPresence(selected, forcePresent)
    const attributes = computed(() => {
      const ids = root.ids(props.value)
      return getTabsContentAttributes({ selected: selected.value, contentID: ids.content, triggerID: ids.trigger })
    })
    return (): VNodeChild => {
      const inactivePresent = !selected.value && presence.present.value
      return h(Primitive, mergeProps(attrs, attributes.value as Record<string, unknown>, {
        as: props.as,
        asChild: props.asChild,
        elementRef: presence.register,
        hidden: presence.hidden.value,
        ...(inactivePresent ? { inert: true, 'aria-hidden': 'true' } : {}),
        'data-scope': part.scope,
      }), {
        default: () => slots['default']?.({ value: props.value, selected: selected.value, present: presence.present.value }),
      })
    }
  },
})

export const TabsIndicator = defineComponent({
  name: 'SectileTabsIndicator',
  inheritAttrs: false,
  props: {
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'span' },
    asChild: { type: Boolean, default: false },
  },
  slots: Object as SlotsType<{ default: (props: { value: string }) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useTabsRootContext('TabsIndicator')
    const part = { scope: root.partContract.scope, part: root.partContract.parts['indicator'] ?? 'indicator' }
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild,
      'aria-hidden': 'true',
      'data-scope': part.scope,
      'data-part': part.part,
      'data-value': root.value.value,
    }), { default: () => slots['default']?.({ value: root.value.value }) })
  },
})

function applyEffects(effects: readonly ListboxEffect<string>[], emit: (event: 'activate', value: string) => void): void {
  for (const effect of effects) if (effect.type === 'dispatch-activation') emit('activate', effect.id)
}
function focusWithin(root: HTMLElement | null): Element | null {
  // A custom renderer's nodes have no document, and no focus to keep.
  const active = root?.ownerDocument?.activeElement ?? null
  return active !== null && active !== root && root?.contains(active) === true ? active : null
}
/** The focused element inside this instance's panel with the given ID; another instance's panels have other IDs. */
function focusInPanel(root: HTMLElement | null, panelID: string | null): Element | null {
  const active = focusWithin(root)
  const panel = active === null || panelID === null ? null : active.ownerDocument.getElementById(panelID)
  return panel !== null && panel.contains(active) ? active : null
}
function stableList(previous: readonly string[] | undefined, next: readonly string[]): readonly string[] {
  return previous !== undefined && (previous === next || sameIDs(previous, next)) ? previous : next
}
/**
 * Browsers differ on a focused element that leaves or hides: some move focus to the body at once, others keep it on the
 * element while it is hidden, made inert, or still rendered by a leave transition fading in full view. Either way the
 * reader has lost their place, and so has a reader still on a part of a removed tab; focus moved elsewhere has not.
 */
function focusLost(element: Element, removed: (trigger: HTMLElement) => boolean): boolean {
  const active = element.ownerDocument.activeElement
  if (active !== element) return active === null || active === element.ownerDocument.body
  if (!element.isConnected || element.closest('[inert]') !== null) return true
  if (typeof element.checkVisibility === 'function' && !element.checkVisibility({ visibilityProperty: true })) return true
  const trigger = itemTrigger(element)
  return trigger !== null && removed(trigger)
}
/** The trigger an element in a tab list belongs to: itself, the one inside it, or the only one in an item around it. */
function itemTrigger(element: Element): HTMLElement | null {
  const list = element.closest('[role="tablist"]')
  for (let node: Element | null = element; list !== null && node !== null && node !== list; node = node.parentElement) {
    if (node.matches('[data-tabs-id]')) return node as HTMLElement
    const triggers = node.querySelectorAll<HTMLElement>('[data-tabs-id]')
    if (triggers.length !== 0) return triggers.length === 1 ? triggers[0] ?? null : null
  }
  return null
}
function focusTrigger(root: HTMLElement, id: string | null): void {
  if (id === null) return
  const token = stableIDToken(id)
  for (const item of root.querySelectorAll<HTMLElement>('[data-tabs-id]')) {
    if (item.dataset['tabsId'] === token) { item.focus(); return }
  }
}
