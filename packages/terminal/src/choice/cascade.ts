import type { Result, StableID } from '@sectile/core'
import { tryCreateDisabledIdentitySet } from '@sectile/core/adapter-runtime'
import type { CascadeListEvent } from '@sectile/core/cascade-list'
import { tryCreateTree, type Tree, type TreeNodeInput } from '@sectile/core/tree'
import type { TerminalKeyboardInput } from '../keyboard.js'

export interface TerminalCascadeChoiceDomain<ID extends StableID = StableID> {
  readonly tree: Tree<ID>
  /** Whether a person may use an item: it is not disabled and the owner's own rule allows it. */
  readonly eligible: (id: ID) => boolean
}

export function tryCreateTerminalCascadeChoiceDomain<ID extends StableID>(options: {
  readonly nodes: readonly TreeNodeInput<ID>[]
  readonly disabledItems?: readonly ID[]
  readonly policies?: { readonly eligible?: (id: ID) => boolean }
}): Result<TerminalCascadeChoiceDomain<ID>> {
  const tree = tryCreateTree(options.nodes)
  if (!tree.ok) return tree
  const disabled = tryCreateDisabledIdentitySet({ contains: (id: ID) => tree.value.has(id) }, options.disabledItems)
  if (!disabled.ok) return disabled
  const supplied = options.policies?.eligible
  return { ok: true, value: Object.freeze({
    tree: tree.value,
    eligible: (id: ID) => !disabled.value.has(id) && (supplied?.(id) ?? true),
  }) }
}

export function toTerminalCascadeChoiceEvent<ID extends StableID>(
  input: TerminalKeyboardInput,
): Extract<CascadeListEvent<ID>, string> | null {
  if (input.key === 'down') return 'next'
  if (input.key === 'up') return 'previous'
  if (input.key === 'right') return 'right'
  if (input.key === 'left') return 'left'
  if (input.key === 'home') return 'first'
  if (input.key === 'end') return 'last'
  if (input.key === 'enter' || input.key === 'space') return 'select'
  return null
}
