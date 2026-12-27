import { CheckboxTreeDisclosure, CheckboxTreeItem, CheckboxTreeRoot, type CheckboxTreeItemSlotProps } from '@sectile/vue/checkbox-tree'
import { TreeViewDisclosure, TreeViewItem, TreeViewRoot, type TreeViewItemSlotProps, type TreeViewRootSlotProps, type TreeViewSelectionMode } from '@sectile/vue/tree-view'
import { computed, defineComponent, h, mergeProps, shallowRef, type Component, type VNodeChild } from 'vue'
import { controlFlag } from '../shared/control.attributes'
import type { FormControlProps } from '../shared/control.attributes'
import { controlRecipe, controlSizeProp, type ControlSize } from '../shared/control.style'
import { useMessages } from '../shared/opus.messages'
import { withPolicyProps, type WithPolicyProps } from '../shared/policy-props'
import { useCompositeValueForm } from '../form/composite-value'
import UICheckboxBox from '../selection/UICheckboxBox.vue'
import { hierarchicalMessages } from './hierarchical.messages'
import { renderTreeChoiceRows, type LabeledTreeNode, type TreeItemSlotProps } from './tree-choice-rows'
import { UICheckboxTreeGroup, UITreeViewGroup } from './tree-groups'

type LabeledTreeRoot<Root> = Root extends abstract new (...args: never[]) => infer Instance
  ? Instance extends { $props: infer Props }
    ? new () => Omit<Instance, '$props' | '$slots'> & {
      $props: Omit<Props, 'asChild'> & {
        nodes: readonly LabeledTreeNode[]
        size?: ControlSize
        /** 단독 상자 모양의 테두리와 모서리를 없애, 패널이나 열 안에 맞춰 넣을 때 씁니다. */
        flush?: boolean
        unmountOnExit?: boolean
      } &
        (Root extends typeof CheckboxTreeRoot ? FormControlProps : object)
      $slots: object
    }
    : Root
  : Root

type InstanceOf<Root> = Root extends abstract new (...args: never[]) => (infer Instance extends { $props: object }) ? Instance : never
/** Types the `item` slot by the nodes it is given, so it keeps the fields the application added to them. */
type WithTreeItems<Instance extends { $props: object }, Item extends LabeledTreeNode, State> = Omit<Instance, '$props' | '$slots'> & {
  $props: Omit<Instance['$props'], 'nodes'> & { nodes: readonly Item[] }
  $slots: { item?(state: TreeItemSlotProps<Item> & State): VNodeChild }
}

function createTreeChoice<Root extends typeof CheckboxTreeRoot | typeof TreeViewRoot>(
  name: string,
  root: Root,
  parts: Pick<Parameters<typeof renderTreeChoiceRows>[0], 'item' | 'group' | 'disclosure' | 'beforeLabel'>,
) {
  return defineComponent({
    name,
    inheritAttrs: false,
    __sectileFormLabelMode: root === CheckboxTreeRoot ? 'labelledby' : undefined,
    props: { size: controlSizeProp, flush: Boolean, unmountOnExit: Boolean },
    setup(props, { attrs, slots, expose }) {
      const handle = shallowRef<{ element?: HTMLElement | null; focus?(options?: FocusOptions): void }>()
      const messages = useMessages('hierarchical', hierarchicalMessages)
      const nodes = () => attrs['nodes'] as readonly LabeledTreeNode[]
      const byID = computed(() => new Map(nodes().map(node => [node.id, node])))
      const label = (id: string) => byID.value.get(id)?.label ?? id
      const renderForm = root === CheckboxTreeRoot ? useCompositeValueForm({
        get name() { return attrs['name'] as string | undefined },
        get form() { return attrs['form'] as string | undefined },
        get required() { return controlFlag(attrs['required']) },
        get disabled() { return controlFlag(attrs['disabled']) },
        get readonly() { return controlFlag(attrs['readonly']) },
      }, {
        values: () => (attrs['modelValue'] as readonly string[] | undefined) ?? [],
        multiple: true,
        focus: '[role="treeitem"][tabindex="0"]',
      }) : undefined
      expose({
        get element() { return handle.value?.element ?? null },
        focus: (options?: FocusOptions) => handle.value?.focus?.(options),
      })
      return () => {
        const content = { default: (state: TreeViewRootSlotProps) => renderTreeChoiceRows({
          ...parts,
          unmountOnExit: props.unmountOnExit,
          label,
          disclosureLabel: messages.value.subitems,
          renderLabel: (id, label, item) => slots['item']?.({
            id, label, node: byID.value.get(id), disabled: item.disabled, expanded: item.expanded,
            ...('checked' in item ? { checked: item.checked } : { selected: item.selected }),
          }),
          icon: id => byID.value.get(id)?.icon,
          children: state.getChildren,
          isBranch: state.isBranch,
        }) }
        const own = {
          ...controlRecipe({ size: props.size }).root, ...props.flush && { 'data-flush': '' },
          textValue: attrs['textValue'] ?? attrs['text-value'] ?? label, asChild: false,
        }
        if (!renderForm) return h(root as Component, { ...attrs, ...own, ref: handle }, content)
        const { name: _name, form: _form, required: _required, ...visual } = attrs
        return renderForm(metadata => h(root as Component, mergeProps(visual, own, metadata, { ref: handle }), content))
      }
    },
  }) as unknown as LabeledTreeRoot<Root>
}

type CheckboxTreeInstance<Item extends LabeledTreeNode> =
  WithTreeItems<InstanceOf<LabeledTreeRoot<typeof CheckboxTreeRoot>>, Item, Pick<CheckboxTreeItemSlotProps, 'checked'>>
export const CheckboxTreeComposition = createTreeChoice('UICheckboxTree', CheckboxTreeRoot, {
  item: CheckboxTreeItem,
  group: UICheckboxTreeGroup,
  disclosure: CheckboxTreeDisclosure,
  beforeLabel: () => h(UICheckboxBox),
}) as unknown as new <Item extends LabeledTreeNode = LabeledTreeNode>(props: CheckboxTreeInstance<Item>['$props']) => CheckboxTreeInstance<Item>

const TreeViewComposition: LabeledTreeRoot<typeof TreeViewRoot> = createTreeChoice('UITreeView', TreeViewRoot, {
  item: TreeViewItem,
  group: UITreeViewGroup,
  disclosure: TreeViewDisclosure,
})
const treeViewPolicyProps = { eligible: true } as const
// The selection mode decides the type of the value: one value or null, or a list.
type TreeViewInstance<Item extends LabeledTreeNode, Mode extends TreeViewSelectionMode> = WithTreeItems<
  InstanceOf<WithPolicyProps<LabeledTreeRoot<typeof TreeViewRoot<Mode>>, typeof treeViewPolicyProps>>, Item, Pick<TreeViewItemSlotProps, 'selected'>>
export const UITreeView = withPolicyProps(TreeViewComposition, treeViewPolicyProps, ['element', 'focus']) as unknown as
  new <Item extends LabeledTreeNode = LabeledTreeNode, Mode extends TreeViewSelectionMode = 'single'>(props: TreeViewInstance<Item, Mode>['$props']) => TreeViewInstance<Item, Mode>
