import { unwrap } from '../../result.js'
import type { InteractionIntent, Result, StableID } from '../../shared.js'
import type { Sequence } from '../../structures/sequence.js'
import type { Tree } from '../../structures/tree.js'
import { adoptState, bindCanonicalState, canonicalOwner, fail, hasCanonicalState, ok } from '../kernel/foundation.js'
import { createMachineUpdate } from '../kernel/machine.js'
import { createCursorState, remainingItem, type CursorState } from '../state/cursor.state.js'

export interface MenuState<ID extends StableID = StableID> {
  readonly open: boolean
  readonly cursor: CursorState<ID>
  /**
   * The items whose submenus are open, from a root item down. The cursor stands in the innermost one of these submenus
   * or on its item, so a submenu that the person has left is closed.
   */
  readonly openPath: readonly ID[]
}

export type MenuEvent<ID extends StableID = StableID> =
  | 'open-popup'
  | 'close-popup'
  | 'next'
  | 'previous'
  | 'next-root'
  | 'previous-root'
  | 'first'
  | 'last'
  | 'open-submenu'
  | 'close-submenu'
  | 'invoke'
  | 'escape'
  | { readonly type: 'focus'; readonly id: ID }
  /** Where a menu that opens puts the focus; `false` leaves it where it is. A plain `open-popup` goes to the first item. */
  | { readonly type: 'open-popup'; readonly focus: false | 'first' | 'last' }
  /** Closes what `close-popup` closes for a person who is somewhere else by now, and leaves the focus there. */
  | { readonly type: 'close-popup'; readonly focus: false }
  /**
   * Goes to an item beside the one whose submenu is open, and opens its own submenu in the place of that one. Nothing
   * happens while no submenu is open there, or when the item has none to open.
   */
  | { readonly type: 'switch-submenu'; readonly id: ID }
  /** Opens the submenu of the current item and leaves the focus on that item. */
  | { readonly type: 'open-submenu'; readonly focus: false }
  /** Runs the current item and leaves the menu as it is. */
  | { readonly type: 'invoke'; readonly close: false }

/** `restore-focus` asks for the focus that was there before the menu opened. */
export type MenuCommand<ID extends StableID = StableID> =
  | { readonly type: 'focus' | 'invoke'; readonly id: ID }
  | { readonly type: 'restore-focus' }

export interface MenuUpdate<ID extends StableID = StableID> {
  readonly state: MenuState<ID>
  readonly commands: readonly MenuCommand<ID>[]
}

export interface MenuPolicies<ID extends StableID = StableID> {
  /** An item that does nothing. A person still goes to it, and so learns that it is there. */
  readonly disabled?: (id: ID) => boolean
}

export interface MenuRules<ID extends StableID = StableID> extends MenuPolicies<ID> {
  /**
   * A menu that is a part of the page, as a menu bar, never closes. Only its submenus do, and the person then goes back
   * to the root item that they came from. Defaults to `false`, for a menu that opens over the page.
   */
  readonly persistent?: boolean
}

export function createMenuState<ID extends StableID>(
  tree: Tree<ID>,
  open = false,
  current: NoInfer<ID> | null = null,
  openPath: readonly NoInfer<ID>[] = [],
): MenuState<ID> {
  return unwrap(tryCreateMenuState(tree, open, current, openPath))
}

export function tryCreateMenuState<ID extends StableID>(
  tree: Tree<ID>,
  open = false,
  current: NoInfer<ID> | null = null,
  openPath: readonly NoInfer<ID>[] = [],
): Result<MenuState<ID>> {
  if (typeof open !== 'boolean') return invalidOpen()
  if (openPath.some((id) => tree.isLeaf(id) !== false)) {
    return fail('construction', 'invalid-menu-open-path', 'Menu open path must name items that have a submenu.')
  }
  if (openPath.some((id, index) => tree.parentOf(id) !== (openPath[index - 1] ?? null))) {
    return fail('construction', 'disconnected-menu-open-path', 'Menu open path must lead from a root item down without a gap.')
  }
  if (!open && (current !== null || openPath.length > 0)) {
    return fail('construction', 'closed-menu-has-active-state', 'Closed menu cannot own a cursor or submenu path.')
  }
  if (current !== null) {
    if (!isVisible(tree, openPath, current)) return fail('construction', 'menu-cursor-hidden', 'Menu cursor must be visible.')
    const depth = tree.depthOf(current) ?? 0
    if (openPath.length > depth && (openPath.length > depth + 1 || openPath[depth] !== current)) {
      return fail(
        'construction',
        'menu-cursor-beside-open-path',
        'Menu cursor must stand in the innermost open submenu or on its item.',
      )
    }
  }
  return ok(menuState(tree, open, current, openPath))
}

/** Whether an event leaves something, which a disabled menu allows as well, or moves in the menu and runs its items. */
export function menuIntent<ID extends StableID>(event: MenuEvent<ID>): InteractionIntent {
  const type = typeof event === 'object' ? event?.type : event
  return type === 'escape' || type === 'close-popup' || type === 'close-submenu' ? 'configure' : 'navigate'
}

/** Whether a command still fits a state, which may be another one than the event asked for when an owner holds it. */
export function menuCommandFits<ID extends StableID>(command: MenuCommand<ID>, state: MenuState<ID>): boolean {
  if (command.type === 'invoke') return true
  return command.type === 'focus' ? state.open && state.cursor.current === command.id : !state.open
}

export function applyMenuEvent<ID extends StableID>(
  tree: Tree<ID>,
  input: MenuState<NoInfer<ID>>,
  event: MenuEvent<NoInfer<ID>>,
  rules: MenuRules<NoInfer<ID>> = {},
): Result<MenuUpdate<ID>> {
  const known = knownState(tree, input)
  if (!known.ok) return known
  const state = known.value
  const type = typeof event === 'object' ? event?.type : event
  if (type === 'open-popup') return openMenu(tree, state, typeof event === 'object' && 'focus' in event ? event.focus : 'first')
  if (type === 'close-popup') return typeof event === 'object' ? leaveBehind(tree, state, rules) : leaveMenu(tree, state, rules)
  if (!state.open) return fail('transition-rejection', 'menu-closed', 'Menu events require an open menu.')
  switch (type) {
    case 'focus': {
      const { id } = event as Extract<MenuEvent<ID>, { readonly type: 'focus' }>
      return isVisible(tree, state.openPath, id)
        ? goTo(tree, state, id, state.openPath.slice(0, tree.depthOf(id) ?? 0))
        : fail('transition-rejection', 'menu-target-hidden', 'Direct menu focus requires a visible item.')
    }
    case 'switch-submenu':
      return switchSubmenu(tree, state, (event as Extract<MenuEvent<ID>, { readonly type: 'switch-submenu' }>).id, rules)
    case 'next':
    case 'previous':
    case 'first':
    case 'last':
      return goAlong(tree, state, type)
    case 'next-root':
    case 'previous-root':
      return goToRoot(tree, state, type === 'next-root' ? 1 : -1, rules)
    case 'open-submenu':
      return openSubmenu(tree, state, rules, typeof event !== 'object')
    case 'close-submenu':
      return closeSubmenu(tree, state)
    case 'escape':
      return state.openPath.length > 0 ? closeSubmenu(tree, state) : leaveMenu(tree, state, rules)
    case 'invoke':
      return invoke(tree, state, rules, typeof event !== 'object')
    default:
      return fail('transition-rejection', 'invalid-menu-event', 'Menu does not know this event.')
  }
}

/** The state of a menu that is a part of the page, which is always open. */
export function createPersistentMenuState<ID extends StableID>(
  tree: Tree<ID>,
  current: NoInfer<ID> | null = null,
  openPath: readonly NoInfer<ID>[] = [],
): MenuState<ID> {
  return unwrap(tryCreatePersistentMenuState(tree, current, openPath))
}

export function tryCreatePersistentMenuState<ID extends StableID>(
  tree: Tree<ID>,
  current: NoInfer<ID> | null = null,
  openPath: readonly NoInfer<ID>[] = [],
): Result<MenuState<ID>> {
  return tryCreateMenuState(tree, true, current, openPath)
}

export function applyPersistentMenuEvent<ID extends StableID>(
  tree: Tree<ID>,
  state: MenuState<ID>,
  event: MenuEvent<NoInfer<ID>>,
  policies: MenuPolicies<NoInfer<ID>> = {},
): Result<MenuUpdate<ID>> {
  return applyMenuEvent(tree, state, event, { ...policies, persistent: true })
}

export interface MenuSyncInput<ID extends StableID = StableID> {
  /** The open state that the owner holds. Left out, the menu stays as it is. */
  readonly open?: boolean | undefined
  /** The event that asked for the open menu. A menu that opens starts where it leads among the present items. */
  readonly request?: MenuEvent<ID> | undefined
}

/**
 * Takes the open state and the items that the owner has now. The state may have been made for other items.
 *
 * Submenus stay open as far as their items are still there. A person whose item is gone goes to the next one after it in
 * the same submenu, else to the nearest one before it, and out of a submenu that is empty now to its item.
 */
export function synchronizeMenuState<ID extends StableID>(
  tree: Tree<ID>,
  state: MenuState<ID>,
  { open = state.open, request }: MenuSyncInput<ID>,
): Result<MenuUpdate<ID>> {
  if (typeof open !== 'boolean') return invalidOpen()
  if (state.open) {
    return open
      ? createMachineUpdate(remainingState(tree, state))
      : createMachineUpdate<MenuState<ID>, MenuCommand<ID>>(menuState(tree, false, null, []), [{ type: 'restore-focus' }])
  }
  const closed = hasCanonicalState(tree, state) ? state : menuState(tree, false, null, [])
  if (!open) return createMachineUpdate(closed)
  return request === undefined ? createMachineUpdate(menuState(tree, true, null, [])) : applyMenuEvent(tree, closed, request)
}

/** A horizontal arrow in reading order; hosts map physical keys through their writing direction. */
export type MenuHorizontalArrow = 'next' | 'previous'
export type MenuHorizontalArrowKind = 'menubar' | 'navigation-menu'

/**
 * Resolve a horizontal arrow from the cursor's tree position. Navigation menus
 * move between roots at root level. Menubars also move between roots from a
 * leaf going next and from a first-level submenu item going previous. Inside
 * submenus the arrow opens or closes one level.
 */
export function resolveMenuHorizontalArrow<ID extends StableID>(
  tree: Tree<ID>,
  state: MenuState<ID>,
  kind: MenuHorizontalArrowKind,
  arrow: MenuHorizontalArrow,
): Extract<MenuEvent<ID>, string> {
  const current = state.cursor.current
  const parent = current === null ? null : tree.parentOf(current)
  const root = arrow === 'next' ? 'next-root' : 'previous-root'
  if (parent === null) return kind === 'menubar' && current === null ? arrow : root
  if (kind === 'menubar' && (arrow === 'next' ? tree.isLeaf(current as ID) : tree.parentOf(parent) === null)) return root
  return arrow === 'next' ? 'open-submenu' : 'close-submenu'
}

/** The items beside the current one, which the arrows and typed letters reach. Without one these are the root items. */
export function menuLevel<ID extends StableID>(tree: Tree<ID>, current: ID | null): Sequence<ID> {
  const parent = current === null ? null : tree.parentOf(current)
  return (parent === null ? null : tree.childrenOf(parent)) ?? tree.roots
}

function openMenu<ID extends StableID>(tree: Tree<ID>, state: MenuState<ID>, focus: false | 'first' | 'last'): Result<MenuUpdate<ID>> {
  if (state.open) return createMachineUpdate(state)
  const id = focus === false ? null : tree.roots.at(focus === 'last' ? tree.roots.size - 1 : 0)
  return id === null ? createMachineUpdate(menuState(tree, true, null, [])) : goTo(tree, state, id, [])
}

function goAlong<ID extends StableID>(
  tree: Tree<ID>,
  state: MenuState<ID>,
  step: 'next' | 'previous' | 'first' | 'last',
): Result<MenuUpdate<ID>> {
  const { current } = state.cursor
  const level = menuLevel(tree, current), last = level.size - 1
  const index = current === null ? null : level.indexOf(current)
  const forward = step === 'next' || step === 'first'
  const wraps = step === 'first' || step === 'last' || index === null || index === (forward ? last : 0)
  const id = level.at(wraps ? forward ? 0 : last : index + (forward ? 1 : -1))
  return id === null
    ? createMachineUpdate(state)
    : goTo(tree, state, id, state.openPath.slice(0, tree.depthOf(id) ?? 0))
}

function goToRoot<ID extends StableID>(tree: Tree<ID>, state: MenuState<ID>, step: 1 | -1, rules: MenuRules<ID>): Result<MenuUpdate<ID>> {
  const { roots } = tree
  if (roots.size === 0) return createMachineUpdate(state)
  let root = state.cursor.current
  for (let parent = root === null ? null : tree.parentOf(root); parent !== null; parent = tree.parentOf(parent)) root = parent
  const index = root === null ? null : roots.indexOf(root)
  const id = roots.at(index === null ? step === 1 ? 0 : roots.size - 1 : (index + step + roots.size) % roots.size) as ID
  // A person who looks through the submenus sees the next one at once.
  const opens = state.openPath.length > 0 && tree.isLeaf(id) === false && rules.disabled?.(id) !== true
  return goTo(tree, state, id, opens ? [id] : [])
}

function openSubmenu<ID extends StableID>(tree: Tree<ID>, state: MenuState<ID>, rules: MenuRules<ID>, enters: boolean): Result<MenuUpdate<ID>> {
  const { current } = state.cursor
  if (current === null) {
    const first = enters ? tree.roots.at(0) : null
    return first === null ? createMachineUpdate(state) : goTo(tree, state, first, [])
  }
  const child = rules.disabled?.(current) === true ? null : tree.childrenOf(current)?.at(0) ?? null
  if (child === null) return createMachineUpdate(state)
  const openPath = [...state.openPath.slice(0, tree.depthOf(current) ?? 0), current]
  return enters ? goTo(tree, state, child, openPath) : createMachineUpdate(stateAt(tree, state, current, openPath))
}

function switchSubmenu<ID extends StableID>(tree: Tree<ID>, state: MenuState<ID>, id: ID, rules: MenuRules<ID>): Result<MenuUpdate<ID>> {
  const { openPath } = state
  if (!isVisible(tree, openPath, id)) return fail('transition-rejection', 'menu-target-hidden', 'Another submenu can only be opened from a visible item.')
  const depth = tree.depthOf(id) ?? 0
  if (openPath.length <= depth || openPath[depth] === id || tree.isLeaf(id) !== false || rules.disabled?.(id) === true) {
    return createMachineUpdate(state)
  }
  return goTo(tree, state, id, [...openPath.slice(0, depth), id])
}

function closeSubmenu<ID extends StableID>(tree: Tree<ID>, state: MenuState<ID>): Result<MenuUpdate<ID>> {
  const { openPath } = state
  return openPath.length === 0
    ? createMachineUpdate(state)
    : goTo(tree, state, openPath[openPath.length - 1] as ID, openPath.slice(0, -1))
}

function invoke<ID extends StableID>(tree: Tree<ID>, state: MenuState<ID>, rules: MenuRules<ID>, closes: boolean): Result<MenuUpdate<ID>> {
  const { current } = state.cursor
  if (current === null || rules.disabled?.(current) === true) return createMachineUpdate(state)
  if (tree.isLeaf(current) === false) return openSubmenu(tree, state, rules, true)
  const run: MenuCommand<ID> = { type: 'invoke', id: current }
  return closes ? leaveMenu(tree, state, rules, run) : createMachineUpdate(state, [run])
}

/** Closes everything that can close. `run` is the item that the person chose, which runs before the focus moves. */
function leaveMenu<ID extends StableID>(
  tree: Tree<ID>,
  state: MenuState<ID>,
  { persistent }: MenuRules<ID>,
  run?: MenuCommand<ID>,
): Result<MenuUpdate<ID>> {
  if (!state.open) return createMachineUpdate(state)
  const before = run === undefined ? [] : [run]
  if (persistent !== true) return createMachineUpdate(menuState(tree, false, null, []), [...before, { type: 'restore-focus' }])
  if (state.openPath.length === 0) return createMachineUpdate(state, before)
  const root = state.openPath[0] as ID
  return createMachineUpdate(stateAt(tree, state, root, []), [...before, { type: 'focus', id: root }])
}

/** Closes everything that can close and moves no focus. The menu then starts at the root item that led to the person's place. */
function leaveBehind<ID extends StableID>(tree: Tree<ID>, state: MenuState<ID>, { persistent }: MenuRules<ID>): Result<MenuUpdate<ID>> {
  if (!state.open) return createMachineUpdate(state)
  if (persistent !== true) return createMachineUpdate(menuState(tree, false, null, []))
  const root = state.openPath[0]
  return createMachineUpdate(root === undefined ? state : stateAt(tree, state, root, []))
}

/** Goes to an item that is shown once `openPath` is open. An item that the person is at already still takes the focus. */
function goTo<ID extends StableID>(tree: Tree<ID>, state: MenuState<ID>, id: ID, openPath: readonly ID[]): Result<MenuUpdate<ID>> {
  return createMachineUpdate<MenuState<ID>, MenuCommand<ID>>(stateAt(tree, state, id, openPath), [{ type: 'focus', id }])
}

function stateAt<ID extends StableID>(tree: Tree<ID>, state: MenuState<ID>, current: ID, openPath: readonly ID[]): MenuState<ID> {
  // The way to an item is always the same one, so two paths differ only in whether its own submenu is open.
  return state.open && state.cursor.current === current && state.openPath.length === openPath.length
    ? state
    : menuState(tree, true, current, openPath)
}

/** The part of an open menu that the items still allow. */
function remainingState<ID extends StableID>(tree: Tree<ID>, state: MenuState<ID>): MenuState<ID> {
  if (hasCanonicalState(tree, state)) return state
  const { cursor: { current }, openPath } = state
  const left = openPath.findIndex((id, index) => tree.isLeaf(id) !== false || tree.parentOf(id) !== (openPath[index - 1] ?? null))
  const path = left === -1 ? openPath : openPath.slice(0, left)
  if (current === null) return menuState(tree, true, null, path)
  const id = isVisible(tree, path, current)
    ? current
    : besideGone(tree, path, current, canonicalOwner(state) as Tree<ID> | undefined)
  const depth = id === null ? 0 : tree.depthOf(id) ?? 0
  return menuState(tree, true, id, path.slice(0, id !== null && path[depth] === id ? depth + 1 : depth))
}

/** The item to go to when the current one is gone, which only its place among the items before can tell. */
function besideGone<ID extends StableID>(
  tree: Tree<ID>,
  openPath: readonly ID[],
  current: ID,
  previousTree: Tree<ID> | undefined,
): ID | null {
  // Each step looks at one level, from the one of the item up to the root items.
  for (let id: ID | null = current; id !== null && previousTree !== undefined; id = previousTree.parentOf(id)) {
    const parent: ID | null = previousTree.parentOf(id)
    if (parent !== null && !openPath.includes(parent)) continue
    const beside = remainingItem(menuLevel(previousTree, id), id, (other) => tree.has(other) && tree.parentOf(other) === parent)
    const next = beside ?? (parent === null ? tree.roots : tree.childrenOf(parent))?.at(0) ?? null
    if (next !== null) return next
  }
  return tree.roots.at(0)
}

/** Whether an item is shown, which asks only for the submenu that holds it. */
function isVisible<ID extends StableID>(tree: Tree<ID>, openPath: readonly ID[], id: ID): boolean {
  const depth = tree.depthOf(id)
  return depth !== null && (depth === 0 || openPath[depth - 1] === tree.parentOf(id))
}

/** A state that Core did not make is checked, and a copy of it goes on, which nobody else can change. */
function knownState<ID extends StableID>(tree: Tree<ID>, state: MenuState<ID>): Result<MenuState<ID>> {
  return adoptState(tree, state, () => tryCreateMenuState(tree, state.open, state.cursor.current, state.openPath))
}

function menuState<ID extends StableID>(tree: Tree<ID>, open: boolean, current: ID | null, openPath: readonly ID[]): MenuState<ID> {
  return bindCanonicalState(tree, Object.freeze({ open, cursor: createCursorState(current), openPath: Object.freeze([...openPath]) }))
}

function invalidOpen(): Result<never> {
  return fail('construction', 'invalid-menu-open', 'Menu open state must be boolean.')
}
