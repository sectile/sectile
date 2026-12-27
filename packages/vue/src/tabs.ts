import {
  computed, defineComponent, h, mergeProps, onBeforeUnmount, provide, shallowRef, watch,
  type PropType, type SlotsType, type VNodeChild,
} from 'vue'
import {
  createTabsController,
  getTabsContentAttributes,
  getTabsListAttributes,
  getTabsRootAttributes,
  getTabsTriggerAttributes,
} from '@sectile/dom/tabs'
import { stableIDToken } from '@sectile/dom/identity'
import type { BoundaryPolicy } from '@sectile/core'
import type { TabsEvent } from '@sectile/core/tabs'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { usePartContract } from './internal/part-contract.js'
import {
  tabsRootContextKey,
  createTabsIDCache,
  useTabsRootContext,
  type TabsRootContext,
} from './internal/tabs-context.js'
import { useHostDirection, useHostID } from './host-provider.js'
import { useChoiceControl, useRovingChoice } from './internal/choice-control.js'
import { useControlledStateInvariant } from './internal/controlled-state.js'
import { focusedElementOf } from './internal/focus.js'
import { highlightEmits, highlightProps, useOwnedHighlight, type HighlightProps } from './internal/highlight.js'
import { useNextTickTask } from './internal/scheduled-task.js'
import { selectionIDs, selectionValue } from './internal/selection-value.js'
import {
  conditionalPresenceProps,
  useConditionalPresence,
  type ConditionalPresenceProps,
} from './presence/conditional-presence.js'

export type TabsActivationMode = 'automatic' | 'manual'
export interface TabsRootProps extends HighlightProps {
  readonly items: readonly string[]
  /** The selected tab, or null while no tab can be selected. */
  readonly modelValue?: string | null
  readonly defaultValue?: string | null
  readonly disabledItems?: readonly string[]
  readonly disabled?: boolean
  readonly?: boolean
  readonly orientation?: 'horizontal' | 'vertical'
  readonly activationMode?: TabsActivationMode
  /** Whether the arrow keys go round the ends. Defaults to `wrap`; steps in an order stop. */
  readonly boundary?: BoundaryPolicy
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}
export interface TabsRootSlotProps { readonly value: string | null; readonly highlightedValue: string | null; readonly disabled: boolean; readonly: boolean }
export interface TabsListProps { readonly label?: string; readonly as?: PrimitiveAs; readonly asChild?: boolean }
/** A tab is disabled through `disabledItems` of the root, which the arrow keys follow as well. */
export interface TabsTriggerProps { readonly value: string; readonly disabled?: never; readonly as?: PrimitiveAs; readonly asChild?: boolean }
export interface TabsTriggerSlotProps { readonly value: string; readonly selected: boolean; readonly highlighted: boolean; readonly disabled: boolean; readonly position: number; readonly count: number }
export interface TabsContentProps extends ConditionalPresenceProps { readonly value: string; readonly as?: PrimitiveAs; readonly asChild?: boolean }
/** `present` stays true through an exit transition, so content can unmount once it ends. */
export interface TabsContentSlotProps { readonly value: string; readonly selected: boolean; readonly present: boolean }
export interface TabsIndicatorProps { readonly as?: PrimitiveAs; readonly asChild?: boolean }

const parts = Object.freeze({ item: 'data-tabs-id', root: '[role="tablist"]' } as const)

export const TabsRoot = defineComponent({
  name: 'SectileTabsRoot',
  inheritAttrs: false,
  props: {
    items: { type: Array as PropType<readonly string[]>, required: true },
    modelValue: { type: String as PropType<string | null>, default: undefined },
    defaultValue: { type: String as PropType<string | null>, default: null },
    ...highlightProps,
    disabledItems: { type: Array as PropType<readonly string[]>, default: () => [] },
    disabled: { type: Boolean, default: false },
    readonly: { type: Boolean, default: false },
    orientation: { type: String as PropType<'horizontal' | 'vertical'>, default: 'horizontal' },
    activationMode: { type: String as PropType<TabsActivationMode>, default: 'automatic' },
    boundary: { type: String as PropType<BoundaryPolicy>, default: 'wrap' },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' },
    asChild: { type: Boolean, default: false },
  },
  emits: {
    'update:modelValue': (_value: string | null): boolean => true,
    ...highlightEmits,
    activate: (_value: string): boolean => true,
  },
  slots: Object as SlotsType<{ default: (props: TabsRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, slots }) {
    useControlledStateInvariant('TabsRoot', 'modelValue', () => props.modelValue)
    const instanceID = useHostID()
    const direction = useHostDirection()
    const rootElement = shallowRef<HTMLElement | null>(null)
    const control = useChoiceControl({
      root: rootElement,
      items: () => props.items,
      disabledItems: () => props.disabledItems,
      multiple: () => false,
      always: true,
      owned: () => props.modelValue === undefined ? undefined : selectionIDs(props.modelValue),
      initial: selectionIDs(props.defaultValue),
      configuration: [() => props.disabled, () => props.readonly, () => props.orientation, () => props.activationMode, () => props.boundary, direction],
      highlight: useOwnedHighlight('TabsRoot', props, (id) => { emit('update:highlightedValue', id) }),
      create: ({ controlled, items, disabledItems, selected, highlight }) => createTabsController<string>({
        items, disabledItems,
        disabled: props.disabled, readOnly: props.readonly,
        orientation: props.orientation, direction: direction.value,
        policies: { activation: props.activationMode, boundary: props.boundary },
        ...(controlled ? { value: selected[0] ?? null } : { defaultValue: selected[0] ?? null }),
        ...highlight,
        onValueChange: (next) => { emit('update:modelValue', next) },
        onHighlightedValueChange: (next) => { emit('update:highlightedValue', next) },
        onActivate: (id) => { emit('activate', id) },
      }),
      sync: (controller, selected, rest) => controller.syncControlledValues({ ...rest, ...(selected === undefined ? {} : { value: selected[0] ?? null }) }),
      propose: (selected) => { emit('update:modelValue', selectionValue(selected, 'single')) },
      replacing: () => {
        // A navigation that has yet to move focus keeps it; the tab the rebuilt cursor rests on receives it.
        const navigating = pendingFocusRoot !== null && departedFocus === null
        // Runs before the tabs render again, so focus is still where the reader left it, unless an earlier change took it.
        const departed = navigating ? null : focusWithin(rootElement.value) ?? departedFocus
        if (!navigating) { pendingFocusRoot = null; departedFocus = null; focusTask.cancel() }
        return () => {
          identities.reconcile()
          // A removed tab, or content beside it such as a close button, takes focus with it; the selected tab receives it.
          if (departed !== null) scheduleFocus(rootElement.value, departed)
        }
      },
    })
    const domain = computed(() => control.controller.value.domain)
    const identities = createTabsIDCache(instanceID, () => domain.value)
    // The trigger of a tab this instance no longer has, recognised by the IDs this instance gave it.
    const removedTrigger = (trigger: HTMLElement): boolean => {
      const token = trigger.dataset['tabsId'] ?? '', id = token.slice(2)
      return stableIDToken(id) === token && identities.get(id).trigger === trigger.id && !domain.value.contains(id)
    }
    let alive = true, pendingFocusRoot: HTMLElement | null = null, departedFocus: Element | null = null
    let mayFocus = (): boolean => true
    const focusTask = useNextTickTask(() => {
      const root = pendingFocusRoot, departed = departedFocus; pendingFocusRoot = null; departedFocus = null
      if (!alive || props.disabled || root === null || !root.isConnected || (departed === null && !mayFocus())) return
      // Recovery moves focus only when the change took it from the element that held it.
      if (departed !== null && !focusLost(departed, removedTrigger)) return
      const { cursor, selection } = control.snapshot.value.state
      // A recovered focus lands on the selected tab, so automatic activation never selects another one.
      focusTrigger(root, departed === null ? cursor.current : selection.selected[0] ?? cursor.current)
    })
    const scheduleFocus = (root: HTMLElement | null | undefined, departed: Element | null = null): void => {
      if (!alive || root == null) return
      pendingFocusRoot = root; departedFocus = departed; focusTask.schedule()
    }
    onBeforeUnmount(() => { alive = false; pendingFocusRoot = null; departedFocus = null; rootElement.value = null; focusTask.cancel(); identities.dispose() })
    const roving = useRovingChoice<TabsEvent<string>>({
      control, parts,
      press: (id) => ({ type: 'activate', id }),
      enter: (id) => ({ type: 'focus', id }),
      leave: 'leave',
      focus: (root, allowed) => { mayFocus = allowed; scheduleFocus(root) },
    })
    const value = computed(() => selectionValue(control.snapshot.value.state.selection.selected, 'single'))
    watch(value, (_next, previous) => {
      // A navigation that has yet to move focus already gives it to a tab.
      if (pendingFocusRoot !== null && departedFocus === null) return
      // Runs before the panels render again: a selection made from inside the panel it hides takes focus with it.
      const departed = focusInPanel(rootElement.value, previous === null ? null : identities.get(previous).content)
      if (departed !== null) scheduleFocus(rootElement.value, departed)
    })
    const highlighted = computed(() => control.snapshot.value.state.cursor.current)
    const part = usePartContract('tabs', 'root')
    provide<TabsRootContext>(tabsRootContextKey, {
      value, highlighted, direction, domain,
      disabled: computed(() => props.disabled), readonly: computed(() => props.readonly), orientation: computed(() => props.orientation),
      disabledItems: control.disabledItems, partContract: part, ids: identities.get,
      listeners: roving.listeners, press: roving.press, enter: roving.enter, isTabStop: roving.isTabStop,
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

export type TabsValueChangeHandler = (value: string | null) => void
export type TabsHighlightedValueChangeHandler = (value: string | null) => void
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
    return (): VNodeChild => h(Primitive, mergeProps(attrs, attributes.value as Record<string, unknown>, { as: props.as, asChild: props.asChild, 'data-scope': part.scope, ...root.listeners }), slots)
  },
})

export const TabsTrigger = defineComponent({
  name: 'SectileTabsTrigger',
  inheritAttrs: false,
  props: {
    value: { type: String, required: true },
    disabled: { type: null as unknown as PropType<never> },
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
      disabled: root.disabled.value || root.disabledItems.value.has(props.value),
    }))
    const attributes = computed(() => {
      const ids = root.ids(props.value)
      return getTabsTriggerAttributes({ id: props.value, selected: state.value.selected, highlighted: state.value.highlighted, tabStop: root.isTabStop(props.value), disabled: state.value.disabled, triggerID: ids.trigger, panelID: ids.content })
    })
    const handleFocus = (event: FocusEvent): void => {
      if ((event.currentTarget as Element | null)?.matches(':focus')) root.enter(props.value)
    }
    return (): VNodeChild => h(Primitive, mergeProps(attrs, attributes.value as Record<string, unknown>, {
      as: props.as, asChild: props.asChild,
      'data-scope': part.scope,
      'data-part': part.part,
      onFocus: handleFocus,
      onClick: (event: MouseEvent) => { root.press(props.value, event) },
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
  slots: Object as SlotsType<{ default: (props: { value: string | null }) => VNodeChild }>,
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

function focusWithin(root: HTMLElement | null): Element | null {
  const active = focusedElementOf(root)
  return active !== null && active !== root && root?.contains(active) === true ? active : null
}
/** The focused element inside this instance's panel with the given ID; another instance's panels have other IDs. */
function focusInPanel(root: HTMLElement | null, panelID: string | null): Element | null {
  const active = focusWithin(root)
  const panel = active === null || panelID === null ? null : (active.getRootNode() as Document | ShadowRoot).getElementById(panelID)
  return panel !== null && panel.contains(active) ? active : null
}
/**
 * Browsers differ on a focused element that leaves or hides: some move focus to the body at once, others keep it on the
 * element while it is hidden, made inert, or still rendered by a leave transition fading in full view. Either way the
 * reader has lost their place, and so has a reader still on a part of a removed tab; focus moved elsewhere has not.
 */
function focusLost(element: Element, removed: (trigger: HTMLElement) => boolean): boolean {
  const active = focusedElementOf(element)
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
