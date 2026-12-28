import { CheckboxTreeDisclosure, CheckboxTreeItem, CheckboxTreeRoot, type CheckboxTreeItemSlotProps } from '@sectile/vue/checkbox-tree'
import { h } from 'vue'
import { withControlModel } from '../clear/clearable.composition'
import { useCompositeValueForm } from '../form/composite-value'
import UICheckboxBox from '../selection/UICheckboxBox.vue'
import type { FormControlProps } from '../shared/control.attributes'
import { createTreeChoice, type InstanceOf, type LabeledTreeRoot, type WithTreeItems } from './tree-choice.composition'
import type { LabeledTreeNode } from './tree-choice-rows'
import { UICheckboxTreeGroup } from './tree-groups'

type CheckboxTreeInstance<Item extends LabeledTreeNode> =
  WithTreeItems<InstanceOf<LabeledTreeRoot<typeof CheckboxTreeRoot, FormControlProps>>, Item, Pick<CheckboxTreeItemSlotProps, 'checked'>>

const CheckboxTreeComposition = createTreeChoice('UICheckboxTree', CheckboxTreeRoot, {
  item: CheckboxTreeItem,
  group: UICheckboxTreeGroup,
  disclosure: CheckboxTreeDisclosure,
  beforeLabel: () => h(UICheckboxBox),
}, useCompositeValueForm) as unknown as new <Item extends LabeledTreeNode = LabeledTreeNode>(props: CheckboxTreeInstance<Item>['$props']) => CheckboxTreeInstance<Item>

export const UICheckboxTree: typeof CheckboxTreeComposition = withControlModel(CheckboxTreeComposition, [], {
  expose: ['element', 'focus'],
})
