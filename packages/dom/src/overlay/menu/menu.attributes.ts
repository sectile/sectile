/** What a menu writes on its elements. It takes no connection, so a server can render the same. */
import type { StableID } from '@sectile/core'
import type { MenuModel } from '@sectile/core/menu'
import type { Tree } from '@sectile/core/tree'
import type { ReadingDirection } from '../../interaction/keyboard.js'

export type MenuKind = 'menu' | 'menubar' | 'navigation-menu' | 'menu-button'
export type MenuCheckedValue = boolean | 'mixed'
/** Where a submenu opens: below its item in a row, and beside it in a column. */
export type MenuSubmenuPlacement = 'below' | 'beside'
type MenuAttributeRecord = Readonly<Record<string, string | number | undefined>>

export interface MenuRootAttributesOptions {
  readonly kind: MenuKind
  readonly label?: string
  readonly direction?: ReadingDirection
  readonly disabled?: boolean
}
export interface MenuTriggerAttributesOptions { readonly open: boolean; readonly disabled?: boolean }
export interface MenuItemAttributesOptions {
  readonly kind: MenuKind
  readonly branch: boolean
  /** Whether this branch's submenu is on the open path. */
  readonly expanded: boolean
  /** Item-level disabled state from disabled items or the disabled policy. */
  readonly disabled?: boolean
  /**
   * Makes an item without a submenu checkable and is its state. `mixed` says that it is on for a part of what the item
   * acts on. Navigation menus have no such items.
   */
  readonly checked?: MenuCheckedValue | undefined
  /** The checkable item is one of a set in which one is checked, so `mixed` counts as unchecked. */
  readonly radio?: boolean
  /** Whether this item is the menu cursor. */
  readonly current: boolean
  /** Whether the cursor item is open, visible, and available; otherwise the fallback item is the Tab entry. */
  readonly currentAvailable: boolean
  /** Whether this item is the result of `getMenuFallbackItem`. */
  readonly fallback: boolean
}
export interface MenuFallbackItemOptions<ID extends StableID> {
  readonly kind: MenuKind
  readonly model: MenuModel<ID>
  /** Whether the menu and the item accept focus. */
  readonly isAvailable: (id: ID) => boolean
}

/** Accessibility attributes the menu connection projects on its root or popup surface, for server rendering and hydration. */
export function getMenuRootAttributes(options: MenuRootAttributesOptions): MenuAttributeRecord {
  return Object.freeze({
    role: options.kind === 'navigation-menu' ? 'navigation' : options.kind === 'menubar' ? 'menubar' : 'menu',
    dir: options.direction ?? 'ltr', 'aria-label': options.label,
    'aria-disabled': options.disabled === true ? 'true' : undefined,
    // Menus use item focus entry: the root itself is never a Tab stop.
    tabindex: -1,
  })
}

/** Accessibility attributes the menu-button connection projects on its trigger. */
export function getMenuTriggerAttributes(options: MenuTriggerAttributesOptions): MenuAttributeRecord {
  return Object.freeze({
    'aria-haspopup': 'menu', 'aria-expanded': String(options.open),
    'aria-disabled': options.disabled === true ? 'true' : undefined,
  })
}

/** Accessibility attributes the menu connection projects on one item, for server rendering and hydration. */
export function getMenuItemAttributes(options: MenuItemAttributesOptions): MenuAttributeRecord {
  const navigation = options.kind === 'navigation-menu'
  const checkable = isMenuItemCheckable(options)
  return Object.freeze({
    role: navigation ? undefined : !checkable ? 'menuitem' : options.radio === true ? 'menuitemradio' : 'menuitemcheckbox',
    'aria-checked': !checkable ? undefined
      : options.checked === 'mixed' && options.radio !== true ? 'mixed' : String(options.checked === true),
    'aria-disabled': options.disabled === true ? 'true' : undefined,
    'aria-haspopup': options.branch && !navigation ? 'menu' : undefined,
    'aria-expanded': options.branch ? String(options.expanded) : undefined,
    tabindex: (options.currentAvailable ? options.current : options.fallback) ? 0 : -1,
  })
}

/** Whether an item has a checked state. One that opens a submenu has none, whatever it is registered with. */
export function isMenuItemCheckable(
  { kind, branch, checked, radio }: Pick<MenuItemAttributesOptions, 'kind' | 'branch' | 'checked' | 'radio'>,
): boolean {
  return kind !== 'navigation-menu' && !branch && (radio === true || checked !== undefined)
}

/** Whether the root items of a menu stand in a row. */
export function isMenuRow(kind: MenuKind): kind is 'menubar' | 'navigation-menu' { return kind === 'menubar' || kind === 'navigation-menu' }

/** Where the submenu of an item opens. `level` counts the items above it, which a root item has none of. */
export function getMenuSubmenuPlacement(kind: MenuKind, level: number): MenuSubmenuPlacement {
  return level === 0 && isMenuRow(kind) ? 'below' : 'beside'
}

export function isMenuFallbackEligible<ID extends StableID>(kind: MenuKind, tree: Tree<ID>, id: ID): boolean {
  return kind !== 'menu-button' && tree.parentOf(id) === null
}

/** The Tab entry used when the cursor is unavailable: the first available top-level item in preorder; popup menus have none. */
export function getMenuFallbackItem<ID extends StableID>(options: MenuFallbackItemOptions<ID>): ID | null {
  if (options.kind === 'menu-button') return null
  for (const id of options.model.tree.roots.ids) if (options.isAvailable(id)) return id
  return null
}
