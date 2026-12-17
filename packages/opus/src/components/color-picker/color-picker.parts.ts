import { cloneVNode, defineComponent, h, useId, type SlotsType, type VNode } from 'vue'

type DefaultSlot = SlotsType<{ default?: () => VNode[] }>

// Lays out a swatch or native input beside the color value, and frames the row when it holds a text input.
export const UIColorPickerSample = defineComponent({
  name: 'UIColorPickerSample',
  slots: Object as DefaultSlot,
  setup(_, { slots }) {
    return () => h('div', { class: 'opus-color-sample' }, slots.default?.())
  },
})

// Frames coordinate inputs as one control divided into equal channels.
export const UIColorPickerChannels = defineComponent({
  name: 'UIColorPickerChannels',
  slots: Object as DefaultSlot,
  setup(_, { slots }) {
    return () => h('div', { class: 'opus-color-channels' }, slots.default?.())
  },
})

// Labels one coordinate input inside the channels frame with short visible text such as R.
export const UIColorPickerChannel = defineComponent({
  name: 'UIColorPickerChannel',
  props: { label: { type: String, required: true } },
  slots: Object as DefaultSlot,
  setup(props, { slots }) {
    const labelId = useId()
    return () => h('label', { class: 'opus-color-channel' }, [
      h('span', { id: labelId }, props.label),
      ...slots.default?.().map(child => withChannelName(child, labelId)) ?? [],
    ])
  },
})

// Names the input by the visible label followed by its own aria-label (R, then Red), so the name always contains the visible text.
function withChannelName(child: VNode, labelId: string): VNode {
  const props = child.props
  if (typeof child.type === 'symbol' || props?.['aria-labelledby'] != null) return child
  const label = props?.['aria-label']
  if (typeof label !== 'string' || label === '') return cloneVNode(child, { 'aria-labelledby': labelId })
  const id = typeof props?.['id'] === 'string' ? props['id'] : `${labelId}-input`
  return cloneVNode(child, { id, 'aria-labelledby': `${labelId} ${id}` })
}
