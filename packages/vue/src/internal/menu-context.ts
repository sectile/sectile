/**
 * What every menu root shares: the item tree, the cursor and open path it renders, and the item, submenu and separator
 * parts. The roots own their connection; an inline menu imports nothing of a popup through this module.
 */
import {
  computed, defineComponent, h, inject, mergeProps, nextTick, provide, shallowReactive, shallowRef, watch,
  type ComputedRef, type PropType, type ShallowRef, type SlotsType, type VNodeChild, type WatchSource,
} from 'vue'
import {
  getMenuFallbackItem, getMenuItemAttributes,
  type MenuConnection, type MenuItemDefinition, type MenuItemRegistration, type MenuKind as MenuConnectionKind, type MenuPolicies,
} from '@sectile/dom/menu'
import { unwrap, type Result } from '@sectile/core/result'
import { stableIDElementToken } from '@sectile/dom/identity'
import { createMenuModel, type MenuModel } from '@sectile/core/menu'
import type { TypeaheadOptions, TypeaheadRules } from '@sectile/core/typeahead'
import type { DOMLayerPresentationSnapshot } from '@sectile/dom/dialog'
import { Primitive, type PrimitiveAs } from '../primitive.js'
import { useHostDirection, useHostID } from '../host-provider.js'
import { invalidateItemProjection, reconcileCollectionState, sameIDs } from './collection.js'
import { containsFocus } from './focus.js'
import { useNamedTypeahead } from './typeahead.js'
import { usePresence } from '../presence/presence.js'

export type MenuKind = 'menu' | 'menu-button' | 'context-menu' | 'menubar' | 'navigation-menu'

export interface MenuModelProps {
  readonly items: readonly MenuItemDefinition<string>[]
  readonly disabledItems?: readonly string[]
  readonly disabled?: boolean
  readonly defaultHighlightedValue?: string | null
  readonly label?: string
  /** The name of an item as a person reads it. Typed letters find items only when it is given. */
  readonly textValue?: (id: string) => string
  /** How typed letters are compared with the names, and how long they wait for the next one. */
  readonly typeahead?: TypeaheadRules
  readonly policies?: MenuPolicies<string>
  /** Removes popup and submenu content once it has closed. Default false. */
  readonly unmountOnExit?: boolean
}
export interface MenuRootProps extends MenuModelProps {
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}
export interface NavigationMenuRootProps extends MenuRootProps {
  /** The item for the current page: its link gets `aria-current="page"`, and it and its ancestors get `data-current`. */
  readonly current?: string
}
export type MenuTextValueResolver = NonNullable<MenuRootProps['textValue']>
export interface MenuRootSlotProps { readonly open: boolean; readonly highlightedValue: string | null; readonly openPath: readonly string[]; readonly disabled: boolean; readonly model: MenuModel<string>; readonly presentation: DOMLayerPresentationSnapshot | undefined }
export interface MenuItemProps {
  readonly value: string
  readonly disabled?: boolean
  /**
   * A boolean makes the item checkable and is its state; change it on `invoke`. Space keeps the menu open. Items with a
   * submenu and navigation menus take no state.
   */
  readonly checked?: boolean | undefined
  /** The checkable item is one of a set in which one is checked. A separator before and after the set limits it. */
  readonly radio?: boolean
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}
export interface MenuItemSlotProps {
  readonly value: string
  readonly highlighted: boolean
  readonly open: boolean
  readonly disabled: boolean
  readonly branch: boolean
  /** The state of a checkable item, undefined for any other. */
  readonly checked: boolean | undefined
}
export interface MenuSubContentProps { readonly for: string; readonly as?: PrimitiveAs; readonly asChild?: boolean }
export interface MenuPartProps { readonly as?: PrimitiveAs; readonly asChild?: boolean }

export const menuPartProps = { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false } }
export const menuModelProps = {
  items: { type: Array as PropType<readonly MenuItemDefinition<string>[]>, required: true },
  disabledItems: { type: Array as PropType<readonly string[]>, default: () => [] }, disabled: { type: Boolean, default: false },
  defaultHighlightedValue: { type: String as PropType<string | null>, default: null }, label: { type: String, default: undefined },
  textValue: { type: Function as PropType<MenuTextValueResolver>, default: undefined },
  typeahead: { type: Object as PropType<TypeaheadRules>, default: undefined },
  policies: { type: Object as PropType<MenuPolicies<string>>, default: undefined },
  unmountOnExit: { type: Boolean, default: false },
} as const

/** The connection methods the parts use, the same for an inline menu and a popup menu. */
type MenuHost = Pick<MenuConnection<string>, 'getSnapshot' | 'setItemAttributes' | 'setSubmenuAttributes' | 'getSubmenuID' | 'refresh'>
type ResolvedModelProps = MenuModelProps & {
  readonly disabledItems: readonly string[]
  readonly disabled: boolean
  readonly defaultHighlightedValue: string | null
}

export interface MenuContext {
  readonly active: Readonly<ShallowRef<boolean>>
  readonly state: MenuRootSlotProps
  readonly kind: MenuKind
  readonly connectionKind: MenuConnectionKind
  readonly direction: ComputedRef<'ltr' | 'rtl'>
  /** Whether the cursor item is open, visible, and available; otherwise the fallback item is the Tab entry. */
  readonly currentAvailable: ComputedRef<boolean>
  readonly fallbackItem: ComputedRef<string | null>
  readonly unmountOnExit: ComputedRef<boolean>
  submenuID(id: string): string
  itemID(id: string): string
  submenuControlID(id: string): string | undefined
  /** Tracks one item's highlight, open and disabled state; read it before the untracked getters below. */
  trackItem(id: string): void
  isItemHighlighted(id: string): boolean
  isItemOpen(id: string): boolean
  isItemDisabled(id: string): boolean
  /** Item disabled state the connection projects: disabled items or the disabled policy. */
  isItemPolicyDisabled(id: string): boolean
  isItemBranch(id: string): boolean
  /** The navigation menu's current item and its ancestors. */
  readonly currentPath: ComputedRef<ReadonlySet<string>>
  readonly current: ComputedRef<string | undefined>
  registerItem(element: HTMLElement | undefined, id: string, registration: MenuItemRegistration): void
  registerSubmenu(element: HTMLElement | undefined, parent: string): void
  refresh(parentID?: string): void
}

/** Construction options every menu connection takes from its root's props. */
export interface MenuHostOptions {
  readonly model: MenuModel<string>
  readonly disabledItems: readonly string[]
  readonly disabled: boolean
  readonly direction: 'ltr' | 'rtl'
  readonly baseID: string
  readonly manageVisibility: false
  readonly policies?: MenuPolicies<string>
  readonly label?: string
  readonly typeahead?: TypeaheadOptions<string>
  readonly defaultHighlightedValue: string | null
  readonly defaultOpenPath?: readonly string[]
}

export interface MenuModelOptions {
  readonly kind: MenuKind
  readonly active: Readonly<ShallowRef<boolean>>
  /** Read reactively. */
  readonly open: () => boolean
  readonly presentation?: () => DOMLayerPresentationSnapshot | undefined
  /** Adds `sheet` to the state of a menu that can be presented as one. */
  readonly sheet?: () => boolean
  /** The navigation menu's current item. */
  readonly current?: () => string | undefined
}

export interface MenuModelOwner {
  readonly context: MenuContext
  readonly state: MenuRootSlotProps
  readonly baseID: string
  /** Props whose change needs a new connection. */
  readonly sources: WatchSource[]
  /** Renders item-level disabled state from the current props. */
  project(): void
  /** Creates a connection with the retained cursor and open path, or without them where the new items refuse them. */
  connect<Host extends MenuHost, Code extends string>(root: HTMLElement, create: (options: MenuHostOptions) => Result<Host, Code>): Host
  /** Publishes the connection's cursor and open path. */
  publish(): void
  /** Whether focus is in the menu; a portaled submenu sits outside its surface. */
  holdsFocus(surface: HTMLElement): boolean
  /** Forgets the connection; the caller disconnects it. */
  release(): void
}

const contextKey = Symbol('SectileMenuRoot')
const emptyPath: ReadonlySet<string> = new Set()
/** Core refuses these when the items changed under a retained cursor or open path. */
const staleStateCodes: ReadonlySet<string> = new Set([
  'invalid-menu-open-path', 'disconnected-menu-open-path', 'closed-menu-has-active-state', 'menu-cursor-hidden',
])

function sameNodes(nodes: readonly MenuItemDefinition<string>[], items: readonly MenuItemDefinition<string>[]): boolean {
  return nodes.length === items.length
    && nodes.every((node, index) => node.id === items[index]?.id && node.parentID === items[index]?.parentID)
}

export function useMenuModel(props: MenuModelProps, options: MenuModelOptions): MenuModelOwner {
  const modelProps = props as ResolvedModelProps
  const { kind, active } = options
  const direction = useHostDirection()
  const baseID = useHostID()
  const connectionKind: MenuConnectionKind = kind === 'context-menu' ? 'menu-button' : kind
  const connection = shallowRef<MenuHost>()
  // Items that differ only in labels, checked states and the like keep the model, and with it the connection.
  let nodes: readonly MenuItemDefinition<string>[] = []
  const model = computed<MenuModel<string>>((previous) => {
    const { items } = modelProps
    if (previous !== undefined && sameNodes(nodes, items)) return previous
    const next = createMenuModel(items)
    nodes = items.map(({ id, parentID }) => ({ id, parentID }))
    return next
  })
  const disabledItems = computed<readonly string[]>((previous) =>
    previous !== undefined && sameIDs(previous, modelProps.disabledItems) ? previous : modelProps.disabledItems)
  const submenuID = (id: string): string => `sectile-menu-${baseID}-submenu-${stableIDElementToken(id)}`
  const unmountOnExit = computed(() => modelProps.unmountOnExit === true)
  const typeahead = useNamedTypeahead(modelProps)
  const current = computed(() => options.current?.())
  const currentPath = computed<ReadonlySet<string>>(() => {
    const id = current.value
    const ancestors = id === undefined ? null : model.value.tree.ancestorsOf(id)
    return ancestors === null ? emptyPath : new Set([id!, ...ancestors])
  })
  let currentHighlighted: string | null = modelProps.defaultHighlightedValue
  let currentOpenPath: readonly string[] = []
  let currentOpenPathSet = new Set<string>()
  let disabledItemSet = new Set(modelProps.disabledItems)
  const itemProjection = shallowReactive(new Map<string, true>())
  // Portaled submenus sit outside the root element, so a new connection cannot find them there.
  const submenus = new Map<string, HTMLElement>()
  const published = shallowReactive({ highlightedValue: currentHighlighted, openPath: currentOpenPath })
  const state = shallowReactive({
    get model(): MenuModel<string> { return model.value },
    get presentation(): DOMLayerPresentationSnapshot | undefined { return options.presentation?.() },
    get open(): boolean { return options.open() },
    get disabled(): boolean { return modelProps.disabled },
    get highlightedValue(): string | null { return published.highlightedValue },
    get openPath(): readonly string[] { return published.openPath },
  })
  if (options.sheet !== undefined) Object.defineProperty(state, 'sheet', { enumerable: true, get: options.sheet })
  // Tab-entry inputs read current props so render agrees with the connection created from them.
  const disabledLookup = computed(() => new Set(modelProps.disabledItems))
  const isAvailable = (id: string): boolean => !modelProps.disabled && !disabledLookup.value.has(id)
    && modelProps.policies?.disabled?.(id) !== true
  // A boolean keeps item rendering independent of ordinary cursor movement.
  const currentAvailable = computed(() => {
    const cursor = state.highlightedValue
    if (cursor === null || !state.open) return false
    const tree = model.value.tree
    if (!tree.has(cursor)) return false
    // Core admits only a visible cursor; the open path is one short ancestor chain.
    const parent = tree.parentOf(cursor)
    return (parent === null || state.openPath.includes(parent)) && isAvailable(cursor)
  })
  const fallbackItem = computed(() => getMenuFallbackItem({ kind: connectionKind, model: model.value, isAvailable }))
  const publishHighlight = (value: string | null): void => {
    const previous = currentHighlighted
    if (previous === value) return
    currentHighlighted = value
    published.highlightedValue = value
    invalidateItemProjection(itemProjection, previous)
    invalidateItemProjection(itemProjection, value)
  }
  const publishOpenPath = (value: readonly string[]): void => {
    if (sameIDs(currentOpenPath, value)) return
    const previousSet = currentOpenPathSet
    const nextSet = new Set(value)
    currentOpenPath = value
    currentOpenPathSet = nextSet
    published.openPath = value
    for (const id of previousSet) if (!nextSet.has(id)) invalidateItemProjection(itemProjection, id)
    for (const id of nextSet) if (!previousSet.has(id)) invalidateItemProjection(itemProjection, id)
  }
  const publish = (): void => {
    const snapshot = connection.value?.getSnapshot().state
    if (snapshot === undefined) return
    publishHighlight(snapshot.cursor.current)
    publishOpenPath(snapshot.openPath)
  }
  const project = (): void => {
    const next = new Set(modelProps.disabledItems)
    // Item attributes read only item-level disabled state, so changed items update even when the root state changes.
    for (const id of disabledItemSet) if (!next.has(id)) invalidateItemProjection(itemProjection, id)
    for (const id of next) if (!disabledItemSet.has(id)) invalidateItemProjection(itemProjection, id)
    disabledItemSet = next
  }
  const registerParts = (root: HTMLElement, owner: MenuHost): void => {
    const registerItems = (scope: HTMLElement): void => {
      scope.querySelectorAll<HTMLElement>('[data-sectile-menu-id]').forEach((element) => {
        const id = element.dataset['sectileMenuId']
        const checked = element.getAttribute('aria-checked')
        if (id !== undefined) owner.setItemAttributes(element, id, {
          disabled: element.dataset['sectileMenuItemDisabled'] !== undefined,
          ...(checked === null ? {} : { checked: checked === 'true', radio: element.getAttribute('role') === 'menuitemradio' }),
        })
      })
    }
    registerItems(root)
    for (const [parent, element] of submenus) {
      if (!root.contains(element)) registerItems(element)
      owner.setSubmenuAttributes(element, parent)
    }
  }

  const context: MenuContext = {
    active, state, kind, connectionKind, direction, currentAvailable, fallbackItem, current, currentPath, submenuID,
    itemID: (id) => `sectile-menu-${baseID}-item-${stableIDElementToken(id)}`,
    unmountOnExit,
    submenuControlID: (id) => connection.value !== undefined ? connection.value.getSubmenuID(id)
      : unmountOnExit.value && !submenus.has(id) ? undefined : submenuID(id),
    trackItem: (id) => { itemProjection.get(id) },
    isItemHighlighted: (id) => currentHighlighted === id,
    isItemOpen: (id) => currentOpenPathSet.has(id),
    isItemDisabled: (id) => state.disabled || disabledItemSet.has(id),
    isItemPolicyDisabled: (id) => disabledItemSet.has(id) || modelProps.policies?.disabled?.(id) === true,
    isItemBranch: (id) => model.value.tree.isLeaf(id) === false,
    refresh: (parentID) => { connection.value?.refresh(parentID ?? null) },
    registerItem: (element, id, registration) => { connection.value?.setItemAttributes(element, id, registration) },
    registerSubmenu: (element, parent) => {
      if (element === undefined) submenus.delete(parent)
      else submenus.set(parent, element)
      const owner = connection.value, previous = owner?.getSubmenuID(parent)
      owner?.setSubmenuAttributes(element, parent)
      if (previous !== owner?.getSubmenuID(parent)) invalidateItemProjection(itemProjection, parent)
    },
  }
  provide<MenuContext>(contextKey, context)

  return {
    context, state, baseID, project, publish,
    sources: [
      model, disabledItems, () => modelProps.disabled, () => modelProps.label,
      typeahead, () => modelProps.policies, direction,
    ],
    connect(root, create) {
      project()
      const cursor = reconcileCollectionState(
        modelProps.items.map((item) => item.id), [], currentHighlighted, modelProps.disabledItems, 'single', { preserveNullCurrent: true },
      ).current
      publishHighlight(cursor)
      const base = {
        model: model.value, disabledItems: modelProps.disabledItems, disabled: modelProps.disabled,
        direction: direction.value, baseID, manageVisibility: false as const,
        ...(modelProps.policies === undefined ? {} : { policies: modelProps.policies }),
        ...(modelProps.label === undefined ? {} : { label: modelProps.label }),
        ...(typeahead.value === undefined ? {} : { typeahead: typeahead.value }),
      }
      const candidate = create({ ...base, defaultHighlightedValue: cursor, defaultOpenPath: currentOpenPath })
      const owner = unwrap(!candidate.ok && staleStateCodes.has(candidate.error.code)
        ? create({ ...base, defaultHighlightedValue: null }) : candidate)
      connection.value = owner
      registerParts(root, owner)
      publish()
      return owner
    },
    release: () => { connection.value = undefined },
    holdsFocus: (surface) => containsFocus(surface) || [...submenus.values()].some(containsFocus),
  }
}

export const MenuItem = defineComponent({
  name: 'SectileMenuItem', inheritAttrs: false,
  props: {
    value: { type: String, required: true }, disabled: { type: Boolean, default: false },
    // Without a default an absent boolean would read as unchecked.
    checked: { type: Boolean as PropType<boolean | undefined>, default: undefined }, radio: { type: Boolean, default: false },
    ...menuPartProps,
  },
  slots: Object as SlotsType<{ default: (props: MenuItemSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useMenuContext('MenuItem')
    const state: MenuItemSlotProps = Object.freeze({
      get value() { return props.value },
      get highlighted() { root.trackItem(props.value); return root.isItemHighlighted(props.value) },
      get open() { root.trackItem(props.value); return root.isItemOpen(props.value) },
      get disabled() { root.trackItem(props.value); return props.disabled || root.isItemDisabled(props.value) },
      get branch() { return root.isItemBranch(props.value) },
      get checked() {
        return root.kind === 'navigation-menu' || root.isItemBranch(props.value) ? undefined : props.checked ?? (props.radio ? false : undefined)
      },
    })
    return (): VNodeChild => {
      // Item-local highlight keeps cursor movement to the old and new items; the
      // fallback is read only while the cursor cannot be the Tab entry.
      const currentAvailable = root.currentAvailable.value
      return h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, elementRef: (node: unknown) => { root.registerItem(node instanceof HTMLElement ? node : undefined, props.value, props) },
        ...getMenuItemAttributes({
          kind: root.connectionKind, branch: state.branch, expanded: state.open,
          disabled: props.disabled || root.isItemPolicyDisabled(props.value), checked: props.checked, radio: props.radio,
          current: state.highlighted, currentAvailable, fallback: !currentAvailable && root.fallbackItem.value === props.value,
        }),
        'data-sectile-menu-id': props.value, 'data-sectile-menu-item-disabled': props.disabled ? '' : undefined,
        id: state.branch && root.kind !== 'navigation-menu' ? root.itemID(props.value) : attrs['id'],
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
  props: { for: { type: String, required: true }, ...menuPartProps },
  slots: Object as SlotsType<{ default: (props: MenuRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useMenuContext('MenuSubContent')
    const element = shallowRef<HTMLElement>()
    const open = computed(() => {
      root.trackItem(props.for)
      return root.state.open && root.isItemOpen(props.for)
    })
    const present = useSubmenuPresence(open, element, { refresh: () => { root.refresh(props.for) }, active: root.active })
    return (): VNodeChild => {
      if (root.unmountOnExit.value && !present.value) return null
      const exiting = !open.value && present.value
      return h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, elementRef: (node: unknown) => { const submenu = node instanceof HTMLElement ? node : undefined; element.value = submenu; root.registerSubmenu(submenu, props.for) },
        id: root.submenuID(props.for), role: root.kind === 'navigation-menu' ? undefined : 'menu', hidden: !root.active.value || !present.value, dir: root.direction.value, 'data-sectile-submenu-for': props.for,
        'aria-labelledby': root.kind === 'navigation-menu' ? undefined : root.itemID(props.for),
        ...(exiting || !root.active.value ? { inert: true, 'aria-hidden': 'true' } : {}),
        'data-placement': 'anchored',
        'data-scope': root.kind === 'navigation-menu' ? 'navigation-menu' : 'menu', 'data-part': 'sub-content', 'data-state': open.value ? 'open' : 'closed',
      }), { default: () => slots['default']?.(root.state) })
    }
  },
})

export const MenuSeparator = defineComponent({
  name: 'SectileMenuSeparator', inheritAttrs: false, props: menuPartProps,
  setup(props, { attrs }) { return (): VNodeChild => h(Primitive, mergeProps(attrs, { as: props.as, asChild: props.asChild, role: 'separator', 'data-scope': 'menu', 'data-part': 'separator' })) },
})

function useSubmenuPresence(
  open: ComputedRef<boolean>,
  element: ShallowRef<HTMLElement | undefined>,
  owner: { readonly refresh: () => void; readonly active: Readonly<ShallowRef<boolean>> },
): ShallowRef<boolean> {
  const retainedReopen = shallowRef(0)
  const present = usePresence(open, element, () => { retainedReopen.value += 1 }, owner.active)
  watch([present, retainedReopen, element, owner.active], async (_next, _previous, onCleanup): Promise<void> => {
    let current = true
    onCleanup(() => { current = false })
    await nextTick()
    // Retry geometry and pending focus after Vue attaches or reveals the surface.
    if (current) owner.refresh()
  }, { flush: 'post' })
  return present
}

export function useMenuContext(part: string): MenuContext {
  const root = inject<MenuContext>(contextKey)
  if (root === undefined) throw new TypeError(`${part} must be used inside a menu root.`)
  return root
}
