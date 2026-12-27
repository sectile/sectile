import { getSequenceReorderOrder, getTreeReorderHierarchy, type SequenceReorderState, type TreeReorderState } from '@sectile/core/reorder'
import type { ReorderRootSlotProps, TreeReorderRootSlotProps } from '@sectile/vue/reorder'

/** The order an open move leads to, as the root of a list or of a tree gives it. */
export type ReorderPreviewResult<ID extends string> = ReturnType<
  ReorderRootSlotProps<ID>['getPreviewState'] | TreeReorderRootSlotProps<ID>['getPreviewState']
>

/** The place of an item among its siblings, counted from 1 as in the scope of a reorder item, or 0 for an unknown one. */
export function getReorderPosition<ID extends string>(state: SequenceReorderState<ID> | TreeReorderState<ID>, id: ID): number {
  return 'ids' in state ? (getSequenceReorderOrder(state).indexOf(id) ?? -1) + 1 : getTreePosition(getTreeReorderHierarchy(state), id)
}

export function getTreePosition<ID extends string>(tree: ReturnType<typeof getTreeReorderHierarchy<ID>>, id: ID): number {
  const parentID = tree.parentOf(id), siblings = parentID === null ? tree.roots : tree.childrenOf(parentID)
  return (siblings?.indexOf(id) ?? -1) + 1
}
