import {
  Fragment, computed, defineComponent, h, inject, mergeProps, nextTick, onBeforeUnmount, onMounted, provide,
  shallowReactive, shallowRef, watch, type Component, type ComputedRef, type EmitFn, type PropType, type ShallowRef, type SlotsType, type VNodeChild,
} from 'vue'
import {
  getMenuFallbackItem, getMenuItemAttributes, getMenuRootAttributes, tryCreateMenu,
  type MenuConnection, type MenuItemDefinition, type MenuKind as MenuConnectionKind, type MenuPolicies,
} from '@sectile/dom/menu'
import { getMenuTriggerAttributes, tryCreateMenuButton, type LayerCloseReason, type PopupOpenChangeDetails } from '@sectile/dom/menu-button'
import { tryCreateContextMenu, type ContextMenuConnection, type ContextMenuOpenOptions } from '@sectile/dom/context-menu'
import { tryCreateMenubar } from '@sectile/dom/menubar'
import { tryCreateNavigationMenu } from '@sectile/dom/navigation-menu'
import { unwrap } from '@sectile/core/result'
import { stableIDElementToken } from '@sectile/dom/identity'
import { createMenuModel, type MenuModel } from '@sectile/core/menu'
import type { DOMLayerPresentationSnapshot } from '@sectile/dom/dialog'
import type {
  PositionOptions,
  PositionStrategy,
} from '@sectile/dom/position'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { positionProps, positionSources, readPositionOptions } from './internal/position-options.js'
import { provideHostLayerParent, useHostDirection, useHostID, useHostLayer } from './host-provider.js'
import { usePopupPresentation } from './internal/popup-presentation.js'
import { providePortalMove } from './internal/portal-move.js'
import {
  invalidateItemProjection,
  reconcileCollectionState,
  sameIDs,
  type ItemProjection,
} from './internal/collection.js'
import { useControlledStateInvariant } from './internal/controlled-state.js'
import { usePresence } from './presence/presence.js'

type MenuKind = 'menu' | 'menu-button' | 'context-menu' | 'menubar' | 'navigation-menu'
export interface MenuRootProps {
  readonly items: readonly MenuItemDefinition<string>[]
  readonly disabledItems?: readonly string[]
  readonly disabled?: boolean
  readonly defaultHighlightedValue?: string | null
  readonly label?: string
  readonly textValue?: (id: string) => string
  readonly policies?: MenuPolicies<string>
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

export interface NavigationMenuRootProps extends MenuRootProps {
  /** The item for the current page: its link gets `aria-current="page"`, and it and its ancestors get `data-current`. */
  readonly current?: string
}
export type MenuTextValueResolver = NonNullable<MenuRootProps['textValue']>
export interface MenuButtonRootProps extends MenuRootProps, Omit<PositionOptions, 'arrowPadding' | 'hideWhenDetached'> {
  readonly open?: boolean
  readonly defaultOpen?: boolean
  readonly position?: boolean
  /** `keep` leaves the menu in place, `hide` (default) hides it until the trigger returns, `close` asks to close it. */
  readonly whenAnchorHidden?: 'keep' | 'hide' | 'close'
}
export interface ContextMenuRootProps extends Omit<MenuButtonRootProps, 'as' | 'asChild'> {
  /** Supply with accepted open state. Null discards a pending invocation. */
  readonly opening?: ContextMenuOpenOptions | null
}
export interface ContextMenuRootExpose {
  openAt(opening: ContextMenuOpenOptions): boolean
}
export interface MenuRootSlotProps { readonly open: boolean; readonly highlightedValue: string | null; readonly openPath: readonly string[]; readonly disabled: boolean; readonly model: MenuModel<string>; readonly presentation: DOMLayerPresentationSnapshot | undefined }
export interface MenuItemProps { readonly value: string; readonly disabled?: boolean; readonly as?: PrimitiveAs; readonly asChild?: boolean }
export interface MenuItemSlotProps { readonly value: string; readonly highlighted: boolean; readonly open: boolean; readonly disabled: boolean; readonly branch: boolean }
export interface MenuSubContentProps { readonly for: string; readonly as?: PrimitiveAs; readonly asChild?: boolean }
export interface MenuPartProps { readonly as?: PrimitiveAs; readonly asChild?: boolean }

interface Context {
  readonly active: Readonly<ShallowRef<boolean>>
  readonly presentation: Readonly<ShallowRef<DOMLayerPresentationSnapshot | undefined>>
  registerPresence(present: ShallowRef<boolean>): () => void
  readonly state: MenuRootSlotProps
  readonly kind: MenuKind
  readonly connectionKind: MenuConnectionKind
  /** Whether the cursor item is open, visible, and available; otherwise the fallback item is the Tab entry. */
  readonly currentAvailable: ComputedRef<boolean>
  readonly fallbackItem: ComputedRef<string | null>
  readonly contentID: string
  readonly triggerID: string
  submenuID(id: string): string
  itemID(id: string): string
  submenuControlID(id: string): string | undefined
  readonly label: ComputedRef<string | undefined>
  readonly direction: ComputedRef<'ltr' | 'rtl'>
  readonly position: ComputedRef<boolean>
  readonly strategy: ComputedRef<PositionStrategy>
  readonly itemProjection: ItemProjection
  isItemHighlighted(id: string): boolean
  isItemOpen(id: string): boolean
  isItemDisabled(id: string): boolean
  /** Item disabled state the connection projects: disabled items or the disabled policy. */
  isItemPolicyDisabled(id: string): boolean
  isItemBranch(id: string): boolean
  /** The navigation menu's current item and its ancestors. */
  readonly currentPath: ComputedRef<ReadonlySet<string>>
  readonly current: ComputedRef<string | undefined>
  registerRoot(element?: HTMLElement): void
  registerTrigger(element?: HTMLElement): void
  /** ID and registration of a popup menu's list, the element inside its content that carries the menu role. */
  readonly listID: string
  registerList(element?: HTMLElement): void
  registerItem(element: HTMLElement | undefined, id: string, disabled: boolean): void
  registerSubmenu(element: HTMLElement | undefined, parent: string): void
  refresh(parentID?: string): void
}
interface ResolvedRootProps extends PositionOptions {
  readonly items: readonly MenuItemDefinition<string>[]
  readonly disabledItems: readonly string[]
  readonly disabled: boolean
  readonly defaultHighlightedValue: string | null
  readonly label?: string
  readonly textValue?: MenuTextValueResolver
  readonly policies?: MenuPolicies<string>
  readonly as: PrimitiveAs
  readonly asChild: boolean
  readonly open?: boolean
  readonly defaultOpen?: boolean
  readonly position?: boolean
  readonly whenAnchorHidden?: 'keep' | 'hide' | 'close'
  readonly opening?: ContextMenuOpenOptions | null
  readonly current?: string
}
const key = Symbol('SectileMenuRoot')
const emptyPath: ReadonlySet<string> = new Set()
const partProps = { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false } }

const commonProps = {
  items: { type: Array as PropType<readonly MenuItemDefinition<string>[]>, required: true },
  disabledItems: { type: Array as PropType<readonly string[]>, default: () => [] }, disabled: { type: Boolean, default: false },
  defaultHighlightedValue: { type: String as PropType<string | null>, default: null }, label: { type: String, default: undefined },
  textValue: { type: Function as PropType<MenuTextValueResolver>, default: undefined },
  policies: { type: Object as PropType<MenuPolicies<string>>, default: undefined },
  as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false },
} as const

const navigationMenuProps = {
  ...commonProps,
  current: { type: String as PropType<string | undefined>, default: undefined },
} as const

const { hideWhenDetached: _hideWhenDetached, ...menuPositionProps } = positionProps
const menuButtonProps = {
  ...commonProps,
  open: { type: Boolean, default: undefined },
  defaultOpen: { type: Boolean, default: false },
  ...menuPositionProps, align: { ...positionProps.align, default: 'start' },
  whenAnchorHidden: { type: String as PropType<'keep' | 'hide' | 'close'>, default: undefined },
} as const
const { as: _contextAs, asChild: _contextAsChild, ...contextOwnerProps } = menuButtonProps
const contextMenuProps = {
  ...contextOwnerProps,
  opening: { type: Object as PropType<ContextMenuOpenOptions | null>, default: undefined },
  align: { type: String as PropType<'start' | 'center' | 'end'>, default: undefined },
  sideOffset: { type: Number, default: 0 },
  strategy: { type: String as PropType<PositionStrategy>, default: 'fixed' },
} as const

const menuEmits = { 'update:open': (_value: boolean): boolean => true, invoke: (_value: string): boolean => true }
// Only a popup menu closes for a cause of its own.
const popupMenuEmits = { ...menuEmits, closeRequest: (_reason: LayerCloseReason): boolean => true }

function createRoot<
  RootProps extends typeof commonProps | typeof navigationMenuProps | typeof menuButtonProps | typeof contextMenuProps,
  Emits extends typeof menuEmits = typeof menuEmits,
>(
  kind: MenuKind,
  rootProps: RootProps,
  providerOnly = false,
  rootEmits: Emits = menuEmits as Emits,
) {
  const popup = kind === 'menu-button' || kind === 'context-menu'
  return defineComponent({
    name: kind === 'context-menu' ? 'SectileContextMenuRoot' : kind === 'menu-button' ? 'SectileMenuButtonRoot' : kind === 'menubar' ? 'SectileMenubarRoot' : kind === 'navigation-menu' ? 'SectileNavigationMenuRoot' : 'SectileMenuRoot',
    inheritAttrs: false,
    props: rootProps,
    emits: rootEmits,
    slots: Object as SlotsType<{ default: (props: MenuRootSlotProps) => VNodeChild }>,
    setup(props, { attrs, emit: rootEmit, expose, slots }) {
      const emit = rootEmit as unknown as EmitFn<typeof popupMenuEmits>
      const runtimeProps = props as unknown as ResolvedRootProps
      const direction = useHostDirection()
      const layerHost = useHostLayer()
      const baseID = useHostID()
      const contentID = `sectile-menu-${baseID}-content`
      const triggerID = `sectile-menu-${baseID}-trigger`
      const listID = `sectile-menu-${baseID}-list`
      const submenuID = (id: string): string => `sectile-menu-${baseID}-submenu-${stableIDElementToken(id)}`
      const itemID = (id: string): string => `sectile-menu-${baseID}-item-${stableIDElementToken(id)}`
      const model = computed(() => createMenuModel(runtimeProps.items))
      const current = computed(() => kind === 'navigation-menu' ? runtimeProps.current : undefined)
      const currentPath = computed<ReadonlySet<string>>(() => {
        const id = current.value
        const ancestors = id === undefined ? null : model.value.tree.ancestorsOf(id)
        return ancestors === null ? emptyPath : new Set([id!, ...ancestors])
      })
      const root = shallowRef<HTMLElement>(); const trigger = shallowRef<HTMLElement>(); const list = shallowRef<HTMLElement>(); const connection = shallowRef<MenuConnection<string> | ContextMenuConnection<string>>()
      providePortalMove(() => connection.value)
      let currentOpening = kind === 'context-menu' && runtimeProps.open === true ? runtimeProps.opening ?? undefined : undefined
      if (kind === 'context-menu') expose({
        openAt(opening: ContextMenuOpenOptions): boolean {
          const owner = connection.value
          return owner !== undefined && 'openAt' in owner && owner.openAt(opening)
        },
      } satisfies ContextMenuRootExpose)
      const controlled = useControlledStateInvariant(
        kind === 'context-menu' ? 'ContextMenuRoot' : 'MenuButtonRoot',
        'open',
        () => popup ? runtimeProps.open : undefined,
      )
      let currentOpen = popup ? runtimeProps.open ?? runtimeProps.defaultOpen ?? false : true
      let currentHighlighted: string | null = runtimeProps.defaultHighlightedValue
      let currentOpenPath: readonly string[] = []
      let currentOpenPathSet = new Set<string>()
      let disabledItemSet = new Set(runtimeProps.disabledItems)
      const itemProjection = shallowReactive(new Map<string, true>())
      const state = shallowReactive({
        get model(): MenuModel<string> { return model.value },
        get presentation(): DOMLayerPresentationSnapshot | undefined { return lifecycle.presentation.value },
        open: popup && runtimeProps.open !== undefined ? runtimeProps.open : currentOpen,
        highlightedValue: currentHighlighted,
        openPath: currentOpenPath,
        disabled: runtimeProps.disabled,
      })
      const lifecycle = usePopupPresentation({ connection, open: computed(() => state.open), connect: () => connect(), refresh: () => refresh() })
      const connectionKind: MenuConnectionKind = popup ? 'menu-button' : kind
      // Tab-entry inputs read current props so render agrees with the connection created from them.
      const disabledLookup = computed(() => new Set(runtimeProps.disabledItems))
      const isAvailable = (id: string): boolean => !runtimeProps.disabled && !disabledLookup.value.has(id)
        && runtimeProps.policies?.disabled?.(id) !== true
      // A boolean keeps item rendering independent of ordinary cursor movement.
      const currentAvailable = computed(() => {
        const current = state.highlightedValue
        if (current === null || !state.open) return false
        const tree = model.value.tree
        if (!tree.has(current)) return false
        // Core admits only a visible cursor; the open path is one short ancestor chain.
        const parent = tree.parentOf(current)
        return (parent === null || state.openPath.includes(parent)) && isAvailable(current)
      })
      const fallbackItem = computed(() => getMenuFallbackItem({ kind: connectionKind, model: model.value, isAvailable }))
      const position = computed(() => popup ? runtimeProps.position ?? true : false)
      const strategy = computed<PositionStrategy>(() => runtimeProps.strategy ?? (kind === 'context-menu' ? 'fixed' : 'absolute'))
      const publishOpen = (value: boolean): void => {
        currentOpen = value
        const publicValue = popup && runtimeProps.open !== undefined
          ? runtimeProps.open
          : value
        if (state.open !== publicValue) state.open = publicValue
      }
      const publishHighlight = (value: string | null): void => {
        const previous = currentHighlighted
        if (previous === value) return
        currentHighlighted = value
        state.highlightedValue = value
        invalidateItemProjection(itemProjection, previous)
        invalidateItemProjection(itemProjection, value)
      }
      const publishOpenPath = (value: readonly string[]): void => {
        const previousSet = currentOpenPathSet
        const nextSet = new Set(value)
        const pathChanged = !sameIDs(currentOpenPath, value)
        currentOpenPath = value
        currentOpenPathSet = nextSet
        if (pathChanged) state.openPath = value
        for (const id of previousSet) if (!nextSet.has(id)) invalidateItemProjection(itemProjection, id)
        for (const id of nextSet) if (!previousSet.has(id)) invalidateItemProjection(itemProjection, id)
      }
      const publishSnapshot = (snapshot: ReturnType<MenuConnection<string>['getSnapshot']>['state']): void => {
        publishOpen(snapshot.open)
        publishHighlight(snapshot.cursor.current)
        publishOpenPath(snapshot.openPath)
      }
      const updateOwnerProjection = (): void => {
        const nextDisabledItems = new Set(runtimeProps.disabledItems)
        // Item attributes read only item-level disabled state, so changed items update even when the root state changes.
        for (const id of disabledItemSet) if (!nextDisabledItems.has(id)) invalidateItemProjection(itemProjection, id)
        for (const id of nextDisabledItems) if (!disabledItemSet.has(id)) invalidateItemProjection(itemProjection, id)
        if (state.disabled !== runtimeProps.disabled) state.disabled = runtimeProps.disabled
        disabledItemSet = nextDisabledItems
      }
      const refresh = (): void => {
        const snapshot = connection.value?.getSnapshot().state; if (snapshot !== undefined) publishSnapshot(snapshot)
        lifecycle.update()
      }
      const refreshParts = (): void => {
        if (root.value === undefined || connection.value === undefined) return
        root.value.querySelectorAll<HTMLElement>('[data-sectile-menu-id]').forEach((element) => { const id = element.dataset['sectileMenuId']; if (id !== undefined) connection.value?.setItemAttributes(element, id, { disabled: element.dataset['sectileMenuItemDisabled'] !== undefined }) })
        root.value.querySelectorAll<HTMLElement>('[data-sectile-submenu-for]').forEach((element) => { const id = element.dataset['sectileSubmenuFor']; if (id !== undefined) connection.value?.setSubmenuAttributes(element, id) })
      }
      const connect = (): void => {
        const navigation = { defaultOpenPath: currentOpenPath }
        disconnect()
        updateOwnerProjection()
        if (root.value === undefined || (popup && trigger.value === undefined)) return
        const reconciled = reconcileCollectionState(
          runtimeProps.items.map((item) => item.id),
          [],
          currentHighlighted,
          runtimeProps.disabledItems,
          'single',
          { preserveNullCurrent: true },
        )
        publishHighlight(reconciled.current)
        const options = {
          root: root.value, model: model.value, disabledItems: runtimeProps.disabledItems, disabled: runtimeProps.disabled,
          direction: direction.value, baseID, manageVisibility: false,
          ...(popup ? {
            ...(layerHost.value === undefined ? {} : { layerHost: layerHost.value }),
            ...readPositionOptions(runtimeProps), position: runtimeProps.position ?? true,
            side: runtimeProps.side ?? 'bottom', align: runtimeProps.align ?? (kind === 'context-menu' && direction.value === 'rtl' ? 'end' : 'start'), sideOffset: runtimeProps.sideOffset ?? (kind === 'context-menu' ? 0 : 8),
            strategy: strategy.value, tracking: runtimeProps.tracking ?? 'events',
            ...(runtimeProps.whenAnchorHidden === undefined ? {} : { whenAnchorHidden: runtimeProps.whenAnchorHidden }),
          } : {}),
          ...(runtimeProps.policies === undefined ? {} : { policies: runtimeProps.policies }),
          defaultHighlightedValue: reconciled.current,
          ...(runtimeProps.label === undefined ? {} : { label: runtimeProps.label }),
          ...(runtimeProps.textValue === undefined ? {} : { typeahead: { textValue: runtimeProps.textValue } }),
          onOpenChange: (value: boolean, { reason }: PopupOpenChangeDetails) => {
            publishOpen(value)
            try { if (reason !== undefined) emit('closeRequest', reason) } finally { emit('update:open', value) }
          },
          onInvoke: (value: string) => emit('invoke', value), onUpdate: refresh,
        }
        const create = (retained: boolean) => {
          const basis = { ...options, ...(retained ? navigation : { defaultHighlightedValue: null }) }
          if (popup) {
            if (list.value === undefined) {
              const family = kind === 'context-menu' ? 'ContextMenu' : 'MenuButton'
              throw new TypeError(`${family}Content requires a ${family}List around its items.`)
            }
            const popupOptions = { ...basis, list: list.value, trigger: trigger.value as HTMLElement, ...(controlled ? { open: runtimeProps.open as boolean } : { defaultOpen: currentOpen }) }
            return kind === 'context-menu'
              ? tryCreateContextMenu({ ...popupOptions, ...(currentOpening === undefined ? {} : { opening: currentOpening }) })
              : tryCreateMenuButton(popupOptions)
          }
          return kind === 'menubar' ? tryCreateMenubar(basis) : kind === 'navigation-menu' ? tryCreateNavigationMenu(basis) : tryCreateMenu(basis)
        }
        const candidate = create(true)
        connection.value = unwrap(!candidate.ok && (candidate.error.code === 'invalid-menu-open-path'
          || candidate.error.code === 'disconnected-menu-open-path' || candidate.error.code === 'closed-menu-has-active-state'
          || candidate.error.code === 'menu-cursor-hidden') ? create(false) : candidate)
        currentOpening = undefined
        refreshParts(); refresh()
      }
      const disconnect = (): void => {
        const owner = connection.value
        if (owner !== undefined && 'getOpening' in owner) currentOpening = owner.getOpening()
        lifecycle.release()
        try { connection.value?.disconnect() } finally { connection.value = undefined }
      }
      let mounted = false
      let connectScheduled = false
      const scheduleConnect = (): void => {
        if (!mounted || connectScheduled) return
        if (!lifecycle.availability.value) { lifecycle.invalidate(); return }
        connectScheduled = true
        void nextTick(() => {
          connectScheduled = false
          if (mounted) lifecycle.reconnect()
        })
      }
      const registerRoot = (element?: HTMLElement): void => {
        if (root.value === element) return
        root.value = element
        if (element === undefined) {
          disconnect()
        } else scheduleConnect()
      }
      const registerTrigger = (element?: HTMLElement): void => {
        if (trigger.value === element) return
        trigger.value = element
        if (element === undefined) {
          disconnect()
        } else scheduleConnect()
      }
      const registerList = (element?: HTMLElement): void => {
        if (list.value === element) return
        list.value = element
        if (element === undefined) {
          disconnect()
        } else scheduleConnect()
      }
      provide<Context>(key, {
        active: lifecycle.active, presentation: lifecycle.presentation, registerPresence: lifecycle.registerPresence,
        state, kind, connectionKind, currentAvailable, fallbackItem, contentID, triggerID, listID, registerList, submenuID, itemID,
        submenuControlID: (id) => connection.value === undefined ? submenuID(id) : connection.value.getSubmenuID(id),
        label: computed(() => runtimeProps.label), direction,
        position, strategy, itemProjection,
        isItemHighlighted: (id) => currentHighlighted === id,
        isItemOpen: (id) => currentOpenPathSet.has(id),
        isItemDisabled: (id) => state.disabled || disabledItemSet.has(id),
        isItemPolicyDisabled: (id) => disabledItemSet.has(id) || runtimeProps.policies?.disabled?.(id) === true,
        isItemBranch: (id) => model.value.tree.isLeaf(id) === false,
        current, currentPath,
        registerRoot, registerTrigger,
        refresh: (parentID) => connection.value?.refresh(parentID ?? null),
        registerItem: (element, id, disabled) => connection.value?.setItemAttributes(element, id, { disabled }),
        registerSubmenu: (element, parent) => {
          const owner = connection.value, previous = owner?.getSubmenuID(parent)
          owner?.setSubmenuAttributes(element, parent)
          if (previous !== owner?.getSubmenuID(parent)) invalidateItemProjection(itemProjection, parent)
        },
      })
      onMounted(() => { mounted = true; lifecycle.reconnect() })
      onBeforeUnmount(() => {
        mounted = false
        try { disconnect() } finally { currentOpening = undefined }
      })
      const syncOpen = (value: boolean | undefined): void => {
        if (!controlled || value === undefined) return
        currentOpen = value
        state.open = value
        lifecycle.prepareModelUpdate()
        const owner = connection.value
        const opening = kind === 'context-menu' ? runtimeProps.opening : undefined
        if (owner === undefined) {
          if (!value || opening === null) currentOpening = undefined
          else if (opening !== undefined) currentOpening = opening
          return
        }
        const result = 'getOpening' in owner ? owner.syncControlledValue(value, opening) : owner.syncControlledValue(value)
        if (!result.ok) throw new TypeError(result.error.message)
        refresh()
      }
      watch([() => runtimeProps.items, () => runtimeProps.disabledItems, () => runtimeProps.disabled, () => runtimeProps.label, () => runtimeProps.textValue, () => runtimeProps.policies, direction, () => runtimeProps.whenAnchorHidden, ...positionSources(runtimeProps)], () => {
        const owner = connection.value
        if (controlled && owner !== undefined && owner.getSnapshot().state.open !== runtimeProps.open) {
          // Adopt the open proposal while its originating controller still owns the focus request.
          syncOpen(runtimeProps.open)
        }
        lifecycle.reconnect()
      })
      if (popup) watch(layerHost, lifecycle.reconnect, { flush: 'post' })
      watch(() => runtimeProps.open, syncOpen)
      if (kind === 'context-menu') watch(() => runtimeProps.opening, value => {
        if (value === null && runtimeProps.open === false) syncOpen(false)
      })
      return (): VNodeChild => {
        if (providerOnly) return h(Fragment as Component, null, slots['default']?.(state) ?? [])
        return h(Primitive, mergeProps(attrs, {
          as: runtimeProps.as, asChild: runtimeProps.asChild, elementRef: (node: unknown) => registerRoot(node instanceof HTMLElement ? node : undefined),
          ...getMenuRootAttributes({
            kind: connectionKind, direction: direction.value, disabled: state.disabled,
            ...(runtimeProps.label === undefined ? {} : { label: runtimeProps.label }),
          }),
          'aria-label': runtimeProps.label,
          ...(!lifecycle.active.value ? { hidden: true, inert: true, 'aria-hidden': 'true' } : {}),
          'data-scope': kind === 'navigation-menu' ? 'navigation-menu' : kind === 'menubar' ? 'menubar' : 'menu', 'data-part': 'root', 'data-state': state.open ? 'open' : 'closed',
        }), { default: () => slots['default']?.(state) })
      }
    },
  })
}

export const MenuRoot = /* @__PURE__ */ createRoot('menu', commonProps)
export const MenubarRoot = /* @__PURE__ */ createRoot('menubar', commonProps)
export const NavigationMenuRoot = /* @__PURE__ */ createRoot('navigation-menu', navigationMenuProps)
export const MenuButtonRoot = /* @__PURE__ */ createRoot('menu-button', menuButtonProps, true, popupMenuEmits)
const ContextMenuRootImplementation = /* @__PURE__ */ createRoot('context-menu', contextMenuProps, true, popupMenuEmits)
export const ContextMenuRoot = ContextMenuRootImplementation as typeof ContextMenuRootImplementation & {
  new(): InstanceType<typeof ContextMenuRootImplementation> & ContextMenuRootExpose
}
export type MenuOpenChangeHandler = NonNullable<InstanceType<typeof MenuRoot>['$props']['onUpdate:open']>
export type MenuInvokeHandler = NonNullable<InstanceType<typeof MenuRoot>['$props']['onInvoke']>
export type MenubarOpenChangeHandler = NonNullable<InstanceType<typeof MenubarRoot>['$props']['onUpdate:open']>
export type MenubarInvokeHandler = NonNullable<InstanceType<typeof MenubarRoot>['$props']['onInvoke']>
export type NavigationMenuOpenChangeHandler = NonNullable<InstanceType<typeof NavigationMenuRoot>['$props']['onUpdate:open']>
export type NavigationMenuInvokeHandler = NonNullable<InstanceType<typeof NavigationMenuRoot>['$props']['onInvoke']>
export type MenuButtonOpenChangeHandler = NonNullable<InstanceType<typeof MenuButtonRoot>['$props']['onUpdate:open']>
export type MenuButtonInvokeHandler = NonNullable<InstanceType<typeof MenuButtonRoot>['$props']['onInvoke']>
export type ContextMenuOpenChangeHandler = NonNullable<InstanceType<typeof ContextMenuRoot>['$props']['onUpdate:open']>
export type ContextMenuInvokeHandler = NonNullable<InstanceType<typeof ContextMenuRoot>['$props']['onInvoke']>

function createPopupTrigger(scope: 'menu-button' | 'context-menu') { return defineComponent({
  name: scope === 'context-menu' ? 'SectileContextMenuTrigger' : 'SectileMenuButtonTrigger', inheritAttrs: false,
  props: { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' }, asChild: { type: Boolean, default: false } },
  slots: Object as SlotsType<{ default: (props: MenuRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) { const root = useRoot(scope === 'context-menu' ? 'ContextMenuTrigger' : 'MenuButtonTrigger'); return (): VNodeChild => {
    const borrowed = scope === 'context-menu' && props.asChild
    if (borrowed && !root.label.value?.trim()) throw new TypeError('ContextMenuRoot requires a nonempty label when its trigger borrows a child.')
    return h(Primitive, mergeProps(attrs, {
    as: props.as, asChild: props.asChild, elementRef: (node: unknown) => root.registerTrigger(node instanceof HTMLElement ? node : undefined),
    ...(borrowed ? {} : { type: props.as === 'button' ? 'button' : undefined, ...(root.state.disabled ? { disabled: true } : {}),
    id: root.triggerID,
    // The context-menu connection leaves its trigger's interaction state to the author.
    ...getMenuTriggerAttributes({ open: root.state.open, disabled: scope === 'menu-button' && root.state.disabled }),
    'aria-controls': root.listID, 'data-scope': scope, 'data-part': 'trigger',
    }),
  }), { default: () => slots['default']?.(root.state) }) } },
}) }
export const MenuButtonTrigger = /* @__PURE__ */ createPopupTrigger('menu-button')
export const ContextMenuTrigger = /* @__PURE__ */ createPopupTrigger('context-menu')

function createPopupContent(scope: 'menu-button' | 'context-menu') { return defineComponent({
  name: scope === 'context-menu' ? 'SectileContextMenuContent' : 'SectileMenuButtonContent', inheritAttrs: false, props: partProps,
  slots: Object as SlotsType<{ default: (props: MenuRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot(scope === 'context-menu' ? 'ContextMenuContent' : 'MenuButtonContent')
    const element = shallowRef<HTMLElement>()
    const open = computed(() => root.state.open)
    provideHostLayerParent({ element, open, active: root.active, presentation: root.presentation })
    const present = useMenuPresence(open, element, root.refresh, root.active)
    onBeforeUnmount(root.registerPresence(present))
    return (): VNodeChild => {
      const exiting = !open.value && present.value
      return h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, elementRef: (node: unknown) => { const content = node instanceof HTMLElement ? node : undefined; element.value = content; root.registerRoot(content) },
        id: root.contentID, dir: root.direction.value, hidden: !root.active.value || !present.value,
        // Only while leaving: the connection reads `inert` when it is made, and `hidden` already covers an inactive surface.
        ...(exiting ? { inert: true, 'aria-hidden': 'true' } : {}),
        style: root.position.value ? { position: root.strategy.value, ...(element.value === undefined ? { visibility: 'hidden' as const } : {}) } : undefined,
        'data-scope': scope, 'data-part': 'content', 'data-state': open.value ? 'open' : 'closed',
      }), { default: () => slots['default']?.(root.state) })
    }
  },
}) }
export const MenuButtonContent = /* @__PURE__ */ createPopupContent('menu-button')
export const ContextMenuContent = /* @__PURE__ */ createPopupContent('context-menu')

function createPopupList(scope: 'menu-button' | 'context-menu') { return defineComponent({
  name: scope === 'context-menu' ? 'SectileContextMenuList' : 'SectileMenuButtonList', inheritAttrs: false, props: partProps,
  slots: Object as SlotsType<{ default: (props: MenuRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot(scope === 'context-menu' ? 'ContextMenuList' : 'MenuButtonList')
    return (): VNodeChild => {
      // An absent label stays absent so an authored name survives.
      const { 'aria-label': _label, ...menu } = getMenuRootAttributes({ kind: root.connectionKind, direction: root.direction.value, disabled: root.state.disabled })
      return h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, elementRef: (node: unknown) => { root.registerList(node instanceof HTMLElement ? node : undefined) },
        ...menu,
        id: root.listID, ...(root.label.value === undefined ? {} : { 'aria-label': root.label.value }),
        'aria-labelledby': root.label.value === undefined ? root.triggerID : undefined,
        'data-scope': scope, 'data-part': 'list',
      }), { default: () => slots['default']?.(root.state) })
    }
  },
}) }
export const MenuButtonList = /* @__PURE__ */ createPopupList('menu-button')
export const ContextMenuList = /* @__PURE__ */ createPopupList('context-menu')

export const MenuItem = defineComponent({
  name: 'SectileMenuItem', inheritAttrs: false,
  props: { value: { type: String, required: true }, disabled: { type: Boolean, default: false }, ...partProps },
  slots: Object as SlotsType<{ default: (props: MenuItemSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('MenuItem')
    const state: MenuItemSlotProps = Object.freeze({
      get value() { return props.value },
      get highlighted() { root.itemProjection.get(props.value); return root.isItemHighlighted(props.value) },
      get open() { root.itemProjection.get(props.value); return root.isItemOpen(props.value) },
      get disabled() { root.itemProjection.get(props.value); return props.disabled || root.isItemDisabled(props.value) },
      get branch() { return root.isItemBranch(props.value) },
    })
    return (): VNodeChild => {
      // Item-local highlight keeps cursor movement to the old and new items; the
      // fallback is read only while the cursor cannot be the Tab entry.
      const currentAvailable = root.currentAvailable.value
      return h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, elementRef: (node: unknown) => { root.registerItem(node instanceof HTMLElement ? node : undefined, props.value, props.disabled) },
      ...getMenuItemAttributes({
        kind: root.connectionKind, branch: state.branch, expanded: state.open,
        disabled: props.disabled || root.isItemPolicyDisabled(props.value),
        current: state.highlighted, currentAvailable, fallback: !currentAvailable && root.fallbackItem.value === props.value,
      }),
      'data-sectile-menu-id': props.value, 'data-sectile-menu-item-disabled': props.disabled ? '' : undefined,
      id: state.branch && root.kind !== 'navigation-menu' ? root.itemID(props.value) : undefined,
      'aria-controls': state.branch ? root.submenuControlID(props.value) : undefined,
      'data-scope': root.kind === 'navigation-menu' ? 'navigation-menu' : root.kind === 'menubar' ? 'menubar' : 'menu', 'data-part': 'item', 'data-highlighted': state.highlighted ? '' : undefined,
      'data-state': state.open ? 'open' : 'closed',
      'aria-current': root.current.value === props.value && !state.branch ? 'page' : undefined,
      'data-current': root.currentPath.value.has(props.value) ? '' : undefined,
    }), { default: () => slots['default']?.(state) })
    }
  },
})

export const MenuSubContent = defineComponent({
  name: 'SectileMenuSubContent', inheritAttrs: false,
  props: { for: { type: String, required: true }, ...partProps },
  slots: Object as SlotsType<{ default: (props: MenuRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('MenuSubContent')
    const element = shallowRef<HTMLElement>()
    const open = computed(() => {
      root.itemProjection.get(props.for)
      return root.state.open && root.isItemOpen(props.for)
    })
    const present = useMenuPresence(open, element, () => root.refresh(props.for), root.active)
    return (): VNodeChild => {
      const exiting = !open.value && present.value
      return h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, elementRef: (node: unknown) => { const submenu = node instanceof HTMLElement ? node : undefined; element.value = submenu; root.registerSubmenu(submenu, props.for) },
        id: root.submenuID(props.for), role: root.kind === 'navigation-menu' ? undefined : 'menu', hidden: !root.active.value || !present.value, dir: root.direction.value, 'data-sectile-submenu-for': props.for,
        'aria-labelledby': root.kind === 'navigation-menu' ? undefined : root.itemID(props.for),
        ...(exiting || !root.active.value ? { inert: true, 'aria-hidden': 'true' } : {}),
        'data-scope': root.kind === 'navigation-menu' ? 'navigation-menu' : 'menu', 'data-part': 'sub-content', 'data-state': open.value ? 'open' : 'closed',
      }), { default: () => slots['default']?.(root.state) })
    }
  },
})

export const MenuSeparator = defineComponent({
  name: 'SectileMenuSeparator', inheritAttrs: false, props: partProps,
  setup(props, { attrs }) { return (): VNodeChild => h(Primitive, mergeProps(attrs, { as: props.as, asChild: props.asChild, role: 'separator', 'data-scope': 'menu', 'data-part': 'separator' })) },
})

function useMenuPresence(
  open: ComputedRef<boolean>,
  element: ShallowRef<HTMLElement | undefined>,
  refresh: () => void,
  active: Readonly<ShallowRef<boolean>>,
): ShallowRef<boolean> {
  const retainedReopen = shallowRef(0)
  const present = usePresence(open, element, () => { retainedReopen.value += 1 }, active)
  watch([present, retainedReopen, element, active], async (_next, _previous, onCleanup): Promise<void> => {
    let active = true
    onCleanup(() => { active = false })
    await nextTick()
    // Retry geometry and pending focus after Vue attaches or reveals the surface.
    if (active) refresh()
  }, { flush: 'post' })
  return present
}

function useRoot(part: string): Context { const root = inject<Context>(key); if (root === undefined) throw new TypeError(`${part} must be used inside a menu root.`); return root }
