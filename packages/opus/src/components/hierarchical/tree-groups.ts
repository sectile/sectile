import { CheckboxTreeGroup } from '@sectile/vue/checkbox-tree'
import { TreeSelectGroup } from '@sectile/vue/tree-select'
import { TreeViewGroup, type TreeViewGroupProps, type TreeViewRootSlotProps } from '@sectile/vue/tree-view'
import { defineComponent, h, shallowRef, type ComponentPublicInstance, type PropType, type SlotsType, type VNodeChild } from 'vue'
import { useAppearanceMotion } from '../shared/appearance.motion'
import { useExitContent } from '../shared/exit-content'
import { actionElement } from '../headless/action-source'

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
    slots: Object as SlotsType<{ default?: (state: TreeViewRootSlotProps) => VNodeChild }>,
    setup(props, { attrs, slots }) {
      const group = shallowRef<HTMLElement>()
      const renderBody = useExitContent(() => props.unmountOnExit, () => group.value)
      const motion = useAppearanceMotion(() => props.unmountOnExit || props.forcePresent === false)
      function register(instance: Element | ComponentPublicInstance | null) { group.value = actionElement(instance) }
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
          ref: register,
          class: [attrs.class, 'ui-expandable-content'],
          ...motion.value,
        }, {
          default: (state: TreeViewRootSlotProps) => h(
            'div',
            { class: 'ui-expandable-clip' },
            renderBody(state.expandedValues.includes(props.for))
              ? [h('div', { class: 'ui-tree-group__rows' }, slots.default?.(state) ?? [])] : undefined,
          ),
        })
      }
    },
  })
}

export const UICheckboxTreeGroup = createTreeGroup('UICheckboxTreeGroup', CheckboxTreeGroup)
export const UITreeViewGroup = createTreeGroup('UITreeViewGroup', TreeViewGroup)
export const UITreeSelectGroup = createTreeGroup('UITreeSelectGroup', TreeSelectGroup)
