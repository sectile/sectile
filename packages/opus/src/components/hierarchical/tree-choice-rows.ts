import { ChevronRight } from '@lucide/vue'
import { h, type Component, type VNode, type VNodeChild } from 'vue'
import UIItemIcon from '../shared/UIItemIcon.vue'

export type LabeledTreeNode<ID extends string = string> = {
  readonly id: ID
  readonly parentID: ID | null
  readonly label?: string
  readonly icon?: Component
}

export function renderTreeChoiceRows<ID extends string>(options: {
  item: Component
  group: Component
  disclosure: Component
  unmountOnExit?: boolean
  label(id: ID): string
  /** Name of a branch's disclosure button, from the branch label. */
  disclosureLabel(label: string): string
  renderLabel?(id: ID, label: string): VNodeChild
  icon?(id: ID): Component | undefined
  children(parent: ID | null): readonly ID[]
  isBranch?(id: ID): boolean
  beforeLabel?(id: ID): VNodeChild
  afterLabel?(id: ID): VNodeChild
}, parent: ID | null = null): VNode[] {
  return options.children(parent).flatMap(id => {
    const label = options.label(id)
    const icon = options.icon?.(id)
    const branch = options.isBranch?.(id) ?? options.children(id).length > 0
    const row = h(options.item, { key: `item:${id}`, value: id, 'aria-label': label }, () => [
      branch ? h(options.disclosure, { for: id, as: 'button', 'aria-label': options.disclosureLabel(label) },
        () => h(ChevronRight, { 'aria-hidden': 'true' }))
        : h('span', { class: 'opus-inset-icon opus-tree-item__leaf', 'data-leaf-dot': icon ? undefined : '', 'aria-hidden': 'true' },
          icon ? [h(UIItemIcon, { icon })] : []),
      options.beforeLabel?.(id),
      branch && icon && h(UIItemIcon, { icon }),
      options.renderLabel?.(id, label) ?? label,
      options.afterLabel?.(id),
    ])
    if (!branch) return [row]
    return [row, h(options.group, { key: `group:${id}`, for: id, unmountOnExit: options.unmountOnExit },
      () => renderTreeChoiceRows(options, id))]
  })
}
