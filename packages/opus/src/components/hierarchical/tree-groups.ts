import { CheckboxTreeGroup } from '@sectile/vue/checkbox-tree'
import { TreeSelectGroup } from '@sectile/vue/tree-select'
import { TreeViewGroup, type TreeViewGroupProps, type TreeViewGroupSlotProps } from '@sectile/vue/tree-view'
import { defineComponent, h, type PropType, type SlotsType, type VNodeChild } from 'vue'
import { useAppearanceMotion } from '../shared/appearance.motion'

function createTreeGroup(name: string, Group: typeof TreeViewGroup) {
  return defineComponent({
    name,
    inheritAttrs: false,
    props: {
      for: { type: String, required: true },
      as: [String, Object, Function] as PropType<TreeViewGroupProps['as']>,
      asChild: Boolean,
      forcePresent: { type: Boolean, default: undefined },
      unmountOnExit: Boolean,
    },
    slots: Object as SlotsType<{ default?: (state: TreeViewGroupSlotProps) => VNodeChild }>,
    setup(props, { attrs, slots }) {
      const motion = useAppearanceMotion(() => props.unmountOnExit || props.forcePresent === false)
      return () => {
        const { unmountOnExit, as, ...partProps } = props
        const styled = !partProps.asChild && as !== 'ul' && as !== 'ol'
        const bindings = {
          ...attrs, ...partProps, ...(as === undefined ? {} : { as }),
          forcePresent: !unmountOnExit && (partProps.forcePresent ?? styled),
        }
        if (!styled) return h(Group, bindings, slots)

        return h(Group, {
          ...bindings,
          class: [attrs.class, 'opus-expandable-content'],
          ...motion.value,
        }, {
          default: (state: TreeViewGroupSlotProps) => h(
            'div',
            { class: 'opus-expandable-clip' },
            !unmountOnExit || state.present
              ? [h('div', { class: 'opus-tree-group__rows' }, slots.default?.(state) ?? [])] : undefined,
          ),
        })
      }
    },
  })
}

export const UICheckboxTreeGroup = createTreeGroup('UICheckboxTreeGroup', CheckboxTreeGroup)
export const UITreeViewGroup = createTreeGroup('UITreeViewGroup', TreeViewGroup)
export const UITreeSelectGroup = createTreeGroup('UITreeSelectGroup', TreeSelectGroup)
