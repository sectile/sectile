import type { PrimitiveAs } from '@sectile/vue/primitive'
import { SequenceReorderItem, TreeReorderItem, type ReorderItemSlotProps } from '@sectile/vue/reorder'
import { defineComponent, h, type PropType, type SlotsType, type VNodeChild } from 'vue'
import { interactionStyleAttributes } from '../../styles/interaction.state'

// The Sectile item owns selection: its root reports gestures and marks a selected item with data-selected.
function createReorderItem(name: string, Item: typeof SequenceReorderItem) {
  return defineComponent({
    name,
    inheritAttrs: false,
    props: {
      value: { type: String, required: true },
      as: [String, Object, Function] as PropType<PrimitiveAs>,
      asChild: Boolean,
      disabled: Boolean,
      fixed: Boolean,
    },
    slots: Object as SlotsType<{ default?: (state: ReorderItemSlotProps) => VNodeChild }>,
    setup(props, { attrs, slots }) {
      return () => h(Item, {
        ...attrs,
        value: props.value,
        ...(props.as === undefined ? {} : { as: props.as }),
        asChild: props.asChild,
        disabled: props.disabled,
        fixed: props.fixed,
        ...interactionStyleAttributes({ disabled: props.disabled }),
      }, {
        default: (state: ReorderItemSlotProps) => slots.default?.(state) ?? [],
      })
    },
  })
}

export const UISequenceReorderItem = createReorderItem('UISequenceReorderItem', SequenceReorderItem)
export const UITreeReorderItem = createReorderItem('UITreeReorderItem', TreeReorderItem)
