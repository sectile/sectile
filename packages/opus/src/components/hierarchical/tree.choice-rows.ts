import { ChevronRight } from "@lucide/vue";
import { h, type Component, type VNode, type VNodeChild } from "vue";
import UIItemIcon from "../shared/UIItemIcon.vue";

export type LabeledTreeNode<ID extends string = string> = {
  readonly id: ID;
  readonly parentID: ID | null;
  readonly label?: string;
  readonly icon?: Component;
};

export function treeChildren<ID extends string>(nodes: readonly LabeledTreeNode<ID>[]) {
  const children = new Map<ID | null, ID[]>();
  for (const { id, parentID } of nodes) {
    const siblings = children.get(parentID);
    if (siblings) siblings.push(id);
    else children.set(parentID, [id]);
  }
  return children;
}

export function renderTreeChoiceRows<ID extends string>(options: {
  item: Component;
  group: Component;
  disclosure: Component;
  unmountOnExit?: boolean;
  label(id: ID): string;
  renderLabel?(id: ID, label: string): VNodeChild;
  icon?(id: ID): Component | undefined;
  children(parent: ID | null): readonly ID[];
  isBranch?(id: ID): boolean;
  beforeLabel?(id: ID): VNodeChild;
  afterLabel?(id: ID): VNodeChild;
}, parent: ID | null = null): VNode[] {
  return options.children(parent).flatMap(id => {
    const label = options.label(id);
    const icon = options.icon?.(id);
    const branch = options.isBranch?.(id) ?? options.children(id).length > 0;
    const row = h(options.item, { key: `item:${id}`, value: id, "aria-label": label }, () => [
      branch ? h(options.disclosure, { for: id, as: "button", "aria-label": `${label} 하위 항목` },
        () => h(ChevronRight, { "aria-hidden": "true" }))
        : h("span", { class: "ui-inset-icon ui-tree-item__leaf", "data-leaf-dot": icon ? undefined : "", "aria-hidden": "true" },
          icon ? [h(UIItemIcon, { icon })] : []),
      options.beforeLabel?.(id),
      branch && icon && h(UIItemIcon, { icon }),
      options.renderLabel?.(id, label) ?? label,
      options.afterLabel?.(id),
    ]);
    if (!branch) return [row];
    return [row, h(options.group, { key: `group:${id}`, for: id, unmountOnExit: options.unmountOnExit },
      () => renderTreeChoiceRows(options, id))];
  });
}
