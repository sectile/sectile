import { defineComponent, h, onBeforeUnmount, shallowRef, watchPostEffect, type Component, type PropType } from 'vue'
import { createResizeTargets } from '../../utils/element-resize'
import UIItemIcon from '../shared/UIItemIcon.vue'

type Segment = { value: string; label: string; icon?: Component }

export function renderSegmentLabel({ label, icon }: Segment) {
  return h('span', { class: 'opus-segmented-label' }, [
    icon && h(UIItemIcon, { icon }),
    h('span', label),
  ])
}

export const UISelectionThumb = defineComponent({
  props: {
    items: { type: Array as PropType<readonly Segment[]>, required: true },
    value: { type: String as PropType<string | null>, default: null },
  },
  setup(props) {
    const layer = shallowRef<HTMLElement>()
    const layout = shallowRef<{
      clip: string
      /** Only a new selection slides the thumb. A segment that moves for another reason takes it along at once. */
      slides: boolean
      labels: { item: Segment; left: number; top: number; width: number; height: number }[]
    }>()
    let placed: { value: string | null; clip: string; slides: boolean } | undefined
    const resize = createResizeTargets(measure)

    function measure() {
      const element = layer.value
      const root = element?.parentElement
      if (!element || !root) {
        resize.disconnect()
        return
      }
      const { items, value } = props

      const segments = [...root.querySelectorAll<HTMLElement>(':scope > [data-opus-segment]')]
      const labels = segments.map(segment => segment.querySelector<HTMLElement>(':scope > .opus-segmented-label'))
      resize.setTargets([root, ...segments, ...labels])

      const bounds = element.getBoundingClientRect()
      const selected = segments.find(segment => segment.dataset['opusSegment'] === value)
      if (!selected || !bounds.width || !bounds.height) {
        placed = undefined
        layout.value = undefined
        return
      }

      // Convert viewport measurements to local coordinates, also inside scaled overlays.
      const style = getComputedStyle(element)
      const width = parseFloat(style.width)
      const height = parseFloat(style.height)
      const scaleX = width / bounds.width
      const scaleY = height / bounds.height
      function position(target: HTMLElement) {
        const rect = target.getBoundingClientRect()
        return {
          left: (rect.left - bounds.left) * scaleX,
          top: (rect.top - bounds.top) * scaleY,
          width: rect.width * scaleX,
          height: rect.height * scaleY,
        }
      }

      const active = position(selected)
      const byValue = new Map(items.map(item => [item.value, item]))
      const insets = [active.top, width - active.left - active.width, height - active.top - active.height, active.left]
      const clip = `inset(${insets.map(inset => `${Math.max(0, inset)}px`).join(' ')} round var(--opus-inset-radius))`
      const slides = placed !== undefined && (placed.clip === clip ? placed.slides : placed.value !== value)
      placed = { value, clip, slides }
      layout.value = {
        clip,
        slides,
        labels: segments.flatMap((segment, index) => {
          const item = byValue.get(segment.dataset['opusSegment'] ?? '')
          const label = labels[index]
          return item && label ? [{ item, ...position(label) }] : []
        }),
      }
    }

    watchPostEffect(measure)
    onBeforeUnmount(resize.disconnect)

    return () => h('span', {
      ref: layer,
      class: 'opus-selection-thumb',
      'aria-hidden': 'true',
      inert: true,
      'data-active': layout.value ? '' : undefined,
      'data-animated': layout.value?.slides || undefined,
      style: { clipPath: layout.value?.clip },
    }, layout.value?.labels.map(({ item, left, top, width, height }) => h('span', {
      key: item.value,
      class: 'opus-selection-thumb__label',
      style: { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` },
    }, [renderSegmentLabel(item)])))
  },
})
