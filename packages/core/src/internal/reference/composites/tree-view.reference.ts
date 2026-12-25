import type { StableID } from '../../../shared.js'
import type { Expansion, Tree } from '../../../structures/tree.js'
import type {
  TreeViewCommand,
  TreeViewEvent,
  TreeViewPolicies,
  TreeViewState,
  TreeViewStateInput,
  TreeViewUpdate,
} from '../../composites/tree-view.composite.js'
import { ReferenceSelectionState, referenceSelectOne, referenceToggleMultipleSelection } from '../state/selection.reference.js'

interface ReferenceTreeViewRejection {
  readonly ok: false
  readonly errorClass: 'transition-rejection'
  readonly errorCode: string
}

export type ReferenceTreeViewResult<ID extends StableID> =
  | { readonly ok: true; readonly value: TreeViewUpdate<ID> }
  | ReferenceTreeViewRejection

export function createReferenceTreeViewState<ID extends StableID>(
  tree: Tree<ID>,
  input: TreeViewStateInput<ID> = {},
): TreeViewState<ID> {
  const expansion = referenceExpansion(tree, input.expanded ?? [])
  const visible = referenceVisible(tree, expansion)
  const current = input.current ?? null
  if (current !== null && !visible.includes(current)) throw new TypeError('reference cursor hidden')
  const preorder = tree.preorder().ids
  const selected = [...new Set(input.selected ?? [])]
  if (selected.some((id) => !preorder.includes(id))) throw new TypeError('reference selection outside tree')
  const anchor = input.anchor ?? null
  if (anchor !== null && !preorder.includes(anchor)) throw new TypeError('reference anchor outside tree')
  return referenceState(expansion, current, new ReferenceSelectionState(selected, anchor))
}

export function applyReferenceTreeViewEvent<ID extends StableID>(
  tree: Tree<ID>,
  state: TreeViewState<ID>,
  event: TreeViewEvent<ID>,
  policies: TreeViewPolicies<ID> = {},
): ReferenceTreeViewResult<ID> {
  if (!referenceEvent(event)) return rejected('invalid-tree-view-event')
  const usable = (id: ID): boolean => policies.eligible?.(id) !== false
  const { expansion } = state
  const visible = referenceVisible(tree, expansion), preorder = tree.preorder().ids
  const current = state.cursor.current
  if (policies.selectionMode === 'single' && state.selection.size > 1) return rejected('invalid-selection-cardinality')
  const chosen = (id: ID) => (policies.selectionMode === 'single' ? referenceSelectOne : referenceToggleMultipleSelection)(
    state.selection, id, referenceDomain(preorder),
  )
  const moved = (id: ID | undefined): ReferenceTreeViewResult<ID> => id === undefined
    ? accepted(state)
    : accepted(referenceState(expansion, id, state.selection), [{ type: 'focus', id }])
  const toggled = (id: ID, open: boolean): Expansion<ID> => referenceExpansion(tree, open
    ? [...expansion.ids, id]
    : expansion.ids.filter((other) => other !== id))

  if (typeof event === 'object') {
    const { id } = event
    if (!preorder.includes(id)) return rejected('tree-view-target-outside-tree')
    if (event.type !== 'set-expanded') {
      if (!visible.includes(id)) return rejected('tree-view-target-hidden')
      if (!usable(id)) return rejected('tree-view-target-ineligible')
      return accepted(referenceState(expansion, id, event.type === 'focus' ? state.selection : chosen(id)), [{ type: 'focus', id }])
    }
    if (!usable(id)) return rejected('tree-view-target-ineligible')
    const next = toggled(id, event.open)
    if (next.ids.length === expansion.ids.length) return accepted(state)
    const shown = referenceVisible(tree, next)
    if (current === null) return accepted(referenceState(next, shown.includes(id) ? id : null, state.selection))
    if (shown.includes(current)) return accepted(referenceState(next, current, state.selection))
    const above = tree.ancestorsOf(current) ?? []
    const target = [...above, ...state.selection.selected, ...shown].find((other) => shown.includes(other) && usable(other)) ?? null
    return accepted(referenceState(next, target, state.selection), target === null ? [] : [{ type: 'focus', id: target }])
  }

  if (event === 'toggle-select') {
    if (current === null) return rejected('no-cursor')
    return usable(current)
      ? accepted(referenceState(expansion, current, chosen(current)))
      : rejected('tree-view-target-ineligible')
  }
  if (event === 'right' || event === 'left') {
    if (current === null) return accepted(state)
    const children = tree.childrenOf(current)?.ids ?? []
    if (children.length > 0 && expansion.has(current) !== (event === 'right')) {
      return usable(current)
        ? accepted(referenceState(toggled(current, event === 'right'), current, state.selection))
        : accepted(state)
    }
    return moved((event === 'right' ? children : tree.ancestorsOf(current) ?? []).find(usable))
  }

  const forward = event === 'next' || event === 'first'
  const ordered = forward ? visible : [...visible].reverse()
  if (event === 'first' || event === 'last') return moved(ordered.find(usable))
  if (current === null) {
    return moved(visible.find((id) => state.selection.has(id) && usable(id)) ?? ordered.find(usable))
  }
  return moved(ordered.slice(ordered.indexOf(current) + 1).find(usable))
}

function referenceExpansion<ID extends StableID>(
  tree: Tree<ID>,
  requested: Iterable<ID>,
): Expansion<ID> {
  const requestedSet = new Set(requested)
  const ids = tree.preorder().ids.filter((id) => {
    const children = tree.childrenOf(id)
    return requestedSet.has(id) && children !== null && children.size > 0
  })
  return Object.freeze({
    ids: Object.freeze(ids),
    size: ids.length,
    has: (id: ID) => ids.includes(id),
  })
}

function referenceVisible<ID extends StableID>(tree: Tree<ID>, expansion: Expansion<ID>): readonly ID[] {
  return tree.preorder().ids.filter((id) => {
    const ancestors = tree.ancestorsOf(id)
    return ancestors !== null && ancestors.every((ancestor) => expansion.has(ancestor))
  })
}

function referenceDomain<ID extends StableID>(ids: readonly ID[]) {
  return {
    size: ids.length,
    at: (index: number) => ids[index] ?? null,
    contains: (id: ID) => ids.includes(id),
    indexOf: (id: ID) => {
      const index = ids.indexOf(id)
      return index < 0 ? null : index
    },
  }
}

function referenceState<ID extends StableID>(
  expansion: Expansion<ID>,
  current: ID | null,
  selection: TreeViewState<ID>['selection'],
): TreeViewState<ID> {
  return Object.freeze({ expansion, cursor: Object.freeze({ current }), selection })
}

function accepted<ID extends StableID>(
  state: TreeViewState<ID>,
  commands: readonly TreeViewCommand<ID>[] = [],
): ReferenceTreeViewResult<ID> {
  return { ok: true, value: Object.freeze({ state, commands: Object.freeze(commands.map((command) => Object.freeze({ ...command }))) }) }
}

function rejected(errorCode: string): ReferenceTreeViewRejection {
  return { ok: false, errorClass: 'transition-rejection', errorCode }
}

function referenceEvent<ID extends StableID>(value: unknown): value is TreeViewEvent<ID> {
  if (typeof value === 'string') {
    return ['next', 'previous', 'first', 'last', 'right', 'left', 'toggle-select'].includes(value)
  }
  return typeof value === 'object' && value !== null && 'type' in value && 'id' in value
    && isReferenceStableID(value.id)
    && (value.type === 'focus' || value.type === 'toggle-select'
      || (value.type === 'set-expanded' && 'open' in value && typeof value.open === 'boolean'))
}

function isReferenceStableID(value: unknown): value is StableID {
  return typeof value === 'string'
    || (typeof value === 'number' && Number.isSafeInteger(value) && !Object.is(value, -0))
}
