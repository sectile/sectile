import type { TreeViewItemSlotProps } from '@sectile/vue/tree-view'
import { h, type Component, type VNode, type VNodeChild } from 'vue'
import UIItemIcon from '../shared/UIItemIcon.vue'
import { BranchIcon } from '../shared/icons'

export type LabeledTreeNode<ID extends string = string> = {
  readonly id: ID
  readonly parentID: ID | null
  readonly label?: string
  readonly icon?: Component
}

/** What every tree `item` slot receives. A tree adds how it marks a chosen node: `selected` or `checked`. */
export type TreeItemSlotProps<Item extends LabeledTreeNode = LabeledTreeNode> = {
  readonly id: Item['id']
  /** The node's label, or its id when it has none. */
  readonly label: string
  /** The node as it was given in `nodes`, with the fields the application added. */
  readonly node: Item
  readonly disabled: boolean
  readonly expanded: boolean
}

export function renderTreeChoiceRows<ID extends string>(options: {
  item: Component
  group: Component
  disclosure: Component
  unmountOnExit?: boolean
  label(id: ID): string
  /** Name of a branch's disclosure button, from the branch label. */
  disclosureLabel(label: string): string
  renderLabel?(id: ID, label: string, state: TreeViewItemSlotProps): VNodeChild
  icon?(id: ID): Component | undefined
  children(parent: ID | null): readonly ID[]
  isBranch?(id: ID): boolean
  beforeLabel?(id: ID): VNodeChild
  afterLabel?(id: ID, state: TreeViewItemSlotProps): VNodeChild
}, parent: ID | null = null): VNode[] {
  return options.children(parent).flatMap(id => {
    const label = options.label(id)
    const icon = options.icon?.(id)
    const branch = options.isBranch?.(id) ?? options.children(id).length > 0
    const row = h(options.item, { key: `item:${id}`, value: id, 'aria-label': label }, { default: (state: TreeViewItemSlotProps) => [
      branch ? h(options.disclosure, { for: id, as: 'button', 'aria-label': options.disclosureLabel(label) },
        () => h(BranchIcon, { 'aria-hidden': 'true' }))
        : h('span', { class: 'opus-inset-icon opus-tree-item__leaf', 'data-leaf-dot': icon ? undefined : '', 'aria-hidden': 'true' },
          icon ? [h(UIItemIcon, { icon })] : []),
      options.beforeLabel?.(id),
      branch && icon && h(UIItemIcon, { icon }),
      options.renderLabel?.(id, label, state) ?? label,
      options.afterLabel?.(id, state),
    ] })
    if (!branch) return [row]
    return [row, h(options.group, { key: `group:${id}`, for: id, unmountOnExit: options.unmountOnExit },
      () => renderTreeChoiceRows(options, id))]
  })
}
