import type { StableID } from '../../../shared.js'
import type { Tree } from '../../../structures/tree.js'
import type { MenuCommand, MenuEvent, MenuRules, MenuState } from '../../composites/menu.composite.js'

/**
 * An open menu told by where the person is. `shown` says whether the submenu of that item is open. All the submenus above
 * it are, and no other one is, so there is no path to keep. Only a menu without a current item has to name one.
 */
type Place<ID extends StableID> =
  | { readonly at: ID; readonly shown: boolean }
  | { readonly at: null; readonly path: readonly ID[] }

export type ReferenceMenuResult<ID extends StableID> =
  | {
    readonly ok: true
    readonly value: {
      readonly state: { readonly open: boolean; readonly current: ID | null; readonly openPath: readonly ID[] }
      readonly commands: readonly MenuCommand<ID>[]
    }
  }
  | { readonly ok: false; readonly errorClass: string; readonly errorCode: string }

export function applyReferenceMenuEvent<ID extends StableID>(
  tree: Tree<ID>,
  state: Pick<MenuState<ID>, 'open' | 'cursor' | 'openPath'>,
  event: MenuEvent<ID>,
  { disabled = () => false, persistent = false }: MenuRules<ID> = {},
): ReferenceMenuResult<ID> {
  /** The way down to an item, with the item itself at the end. */
  const way = (id: ID): readonly ID[] => {
    const parent = tree.parentOf(id)
    return parent === null ? [id] : [...way(parent), id]
  }
  const beside = (id: ID | null): readonly ID[] => {
    const parent = id === null ? null : tree.parentOf(id)
    return parent === null ? tree.roots.ids : tree.childrenOf(parent)?.ids ?? []
  }
  const children = (id: ID): readonly ID[] => tree.childrenOf(id)?.ids ?? []
  const openOf = (place: Place<ID>): readonly ID[] =>
    'path' in place ? place.path : place.shown ? way(place.at) : way(place.at).slice(0, -1)

  const answer = (place: Place<ID> | null, commands: readonly MenuCommand<ID>[]): ReferenceMenuResult<ID> => ({
    ok: true,
    value: {
      state: place === null
        ? { open: false, current: null, openPath: [] }
        : { open: true, current: place.at, openPath: openOf(place) },
      commands,
    },
  })
  const goes = (at: ID | undefined, shown = false): ReferenceMenuResult<ID> =>
    at === undefined ? stays() : answer({ at, shown }, [{ type: 'focus', id: at }])
  const refuses = (errorCode: string): ReferenceMenuResult<ID> => ({ ok: false, errorClass: 'transition-rejection', errorCode })

  const { current } = state.cursor
  const here: Place<ID> | null = !state.open ? null
    : current === null ? { at: null, path: state.openPath } : { at: current, shown: state.openPath.includes(current) }
  const stays = (commands: readonly MenuCommand<ID>[] = []): ReferenceMenuResult<ID> => answer(here, commands)
  const type = typeof event === 'object' ? event.type : event

  /** Everything that can close does. */
  const leaves = (before: readonly MenuCommand<ID>[] = []): ReferenceMenuResult<ID> => {
    if (here === null) return stays()
    if (!persistent) return answer(null, [...before, { type: 'restore-focus' }])
    const root = openOf(here)[0]
    return root === undefined ? stays(before) : answer({ at: root, shown: false }, [...before, { type: 'focus', id: root }])
  }
  const enters = (id: ID): ReferenceMenuResult<ID> => disabled(id) ? stays() : goes(children(id)[0])

  if (type === 'close-popup') {
    if (typeof event !== 'object') return leaves()
    // The same place as after leaving, told without the way there.
    const left = leaves()
    return left.ok ? { ok: true, value: { state: left.value.state, commands: [] } } : left
  }
  if (type === 'open-popup') {
    if (here !== null) return stays()
    const focus = typeof event === 'object' && 'focus' in event ? event.focus : 'first'
    const at = focus === false ? undefined : focus === 'last' ? tree.roots.ids.at(-1) : tree.roots.ids[0]
    return at === undefined ? answer({ at: null, path: [] }, []) : goes(at)
  }
  if (here === null) return refuses('menu-closed')
  const opened = openOf(here)
  if (typeof event === 'object') {
    if (event.type === 'focus') {
      return tree.has(event.id) && way(event.id).slice(0, -1).every((id) => opened.includes(id))
        ? goes(event.id)
        : refuses('menu-target-hidden')
    }
    if (event.type === 'switch-submenu') {
      const { id } = event
      if (!tree.has(id) || !way(id).slice(0, -1).every((above) => opened.includes(above))) return refuses('menu-target-hidden')
      const rival = beside(id).find((other) => other !== id && opened.includes(other))
      return rival === undefined || children(id).length === 0 || disabled(id) ? stays() : goes(id, true)
    }
    if (event.type === 'open-submenu') {
      return here.at === null || disabled(here.at) || children(here.at).length === 0 ? stays() : answer({ at: here.at, shown: true }, [])
    }
  }
  const items = beside(here.at), place = here.at === null ? null : items.indexOf(here.at)
  const roots = tree.roots.ids, root = here.at === null ? null : roots.indexOf(way(here.at)[0] as ID)
  const root2 = (index: number): ReferenceMenuResult<ID> => {
    const id = roots[(index + roots.length) % roots.length]
    return goes(id, id !== undefined && opened.length > 0 && children(id).length > 0 && !disabled(id))
  }
  switch (type) {
    case 'first': return goes(items[0])
    case 'last': return goes(items.at(-1))
    case 'next': return goes(place === null ? items[0] : items[(place + 1) % items.length])
    case 'previous': return goes(place === null ? items.at(-1) : items.at(place - 1))
    case 'next-root': return root2(root === null ? 0 : root + 1)
    case 'previous-root': return root2(root === null ? -1 : root - 1)
    case 'open-submenu': return here.at === null ? goes(roots[0]) : enters(here.at)
    case 'close-submenu': return goes(opened.at(-1))
    case 'escape': return opened.length === 0 ? leaves() : goes(opened.at(-1))
    case 'invoke':
      if (here.at === null || disabled(here.at)) return stays()
      if (children(here.at).length > 0) return enters(here.at)
      return typeof event === 'object' ? stays([{ type: 'invoke', id: here.at }]) : leaves([{ type: 'invoke', id: here.at }])
    default: return refuses('invalid-menu-event')
  }
}
