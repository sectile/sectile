<script setup lang="ts">
import { computed, readonly, shallowRef, useTemplateRef, watch } from 'vue'
import { scrollEdges, type ScrollEdge, type ScrollState } from './scroll-area.controller'

const props = withDefaults(defineProps<{
  state: ScrollState
  viewport?: HTMLElement | null
  edges?: readonly ScrollEdge[]
  sticky?: readonly (HTMLElement | null)[]
}>(), { edges: () => scrollEdges })

const element = useTemplateRef<HTMLDivElement>('element')
const emptyInsets = { top: 0, right: 0, bottom: 0, left: 0 }
const gutters = shallowRef(emptyInsets)
const stickyInsets = shallowRef(emptyInsets)
const insets = computed(() => ({
  top: gutters.value.top + stickyInsets.value.top,
  right: gutters.value.right + stickyInsets.value.right,
  bottom: gutters.value.bottom + stickyInsets.value.bottom,
  left: gutters.value.left + stickyInsets.value.left,
}))
defineExpose({ element, insets: readonly(insets) })

watch(
  [() => props.viewport ?? element.value, () => props.sticky, () => props.state.width, () => props.state.height],
  ([viewport, sticky], _, onCleanup) => {
    // The scroll state is measured after layout; waiting for it keeps mounting from forcing a layout here.
    if (!viewport || (!props.state.width && !props.state.height)) return
    const pinned = sticky?.filter((node): node is HTMLElement => node !== null && viewport.contains(node)) ?? []

    const measure = () => {
      const left = viewport.clientLeft
      const top = viewport.clientTop
      gutters.value = {
        top, left,
        right: Math.max(0, viewport.offsetWidth - viewport.clientWidth - left),
        bottom: Math.max(0, viewport.offsetHeight - viewport.clientHeight - top),
      }
      const next = { ...emptyInsets }

      for (const node of pinned) {
        const style = getComputedStyle(node)
        if (style.position !== 'sticky' || !node.offsetWidth || !node.offsetHeight) continue
        for (const edge of scrollEdges) {
          const offset = Number.parseFloat(style.getPropertyValue(edge))
          if (!Number.isFinite(offset)) continue
          const size = edge === 'top' || edge === 'bottom' ? node.offsetHeight : node.offsetWidth
          next[edge] = Math.max(next[edge], offset + size)
        }
      }

      stickyInsets.value = next
    }

    measure()
    if (!pinned.length) return
    const resize = new ResizeObserver(measure)
    for (const node of pinned) resize.observe(node, { box: 'border-box' })
    onCleanup(() => resize.disconnect())
  },
  { flush: 'post' },
)

const activeEdges = computed(() => {
  const { state, edges } = props
  if (!state.width || !state.height) return ''
  return edges.filter(edge => !state.atEdge[edge]).join(' ')
})

const maskStyle = computed(() => {
  if (!activeEdges.value) return
  const edges = activeEdges.value.split(' ')
  const viewport = props.viewport
  const edgeColor = viewport ? 'black' : 'transparent'
  const interiorColor = viewport ? 'transparent' : 'black'

  function fadeSize(edge: ScrollEdge) {
    if (!edges.includes(edge)) return
    return `min(var(--opus-scroll-fade-${edge}, var(--opus-scroll-fade-size, var(--opus-space-lg))), 50%)`
  }

  function axisMask(startEdge: ScrollEdge, endEdge: ScrollEdge) {
    const start = fadeSize(startEdge)
    const end = fadeSize(endEdge)
    if (!start && !end) return
    const direction = startEdge === 'left' ? 'to right' : 'to bottom'
    return `linear-gradient(${direction}, ${start ? edgeColor : interiorColor}, ${interiorColor} ${start ?? '0px'}, ${interiorColor} calc(100% - ${end ?? '0px'}), ${end ? edgeColor : interiorColor})`
  }

  const fades = [axisMask('left', 'right'), axisMask('top', 'bottom')].filter(Boolean)

  if (viewport) {
    // Subtract only the edge fades. Native scrolling can expose more content before the next scroll event.
    const { top, right, bottom, left } = stickyInsets.value
    const { x, y, width, height } = props.state
    const opaque = [
      top && `linear-gradient(black, black) ${x}px ${y}px / ${width}px ${top}px no-repeat add`,
      right && `linear-gradient(black, black) ${x + width - right}px ${y}px / ${right}px ${height}px no-repeat add`,
      bottom && `linear-gradient(black, black) ${x}px ${y + height - bottom}px / ${width}px ${bottom}px no-repeat add`,
      left && `linear-gradient(black, black) ${x}px ${y}px / ${left}px ${height}px no-repeat add`,
    ].filter(Boolean)
    const bounds = `${x + left}px ${y + top}px / ${Math.max(0, width - left - right)}px ${Math.max(0, height - top - bottom)}px`
    const layers = [...opaque, 'linear-gradient(black, black) subtract', ...fades.map(fade => `${fade} ${bounds} no-repeat add`)]
    return { '--opus-scroll-fade-mask': layers.join(', ') }
  }

  // Keep sticky elements and native scrollbar gutters opaque.
  const { top, right, bottom, left } = insets.value
  const opaque = scrollEdges.flatMap((edge) => {
    const inset = insets.value[edge]
    if (!inset) return []
    const vertical = edge === 'left' || edge === 'right'
    const size = vertical ? `${inset}px 100%` : `100% ${inset}px`
    return [`linear-gradient(black, black) ${edge} / ${size} no-repeat add`]
  })
  const width = left || right ? `max(0px, 100% - ${left + right}px)` : '100%'
  const height = top || bottom ? `max(0px, 100% - ${top + bottom}px)` : '100%'
  const layers = [...opaque, ...fades.map(fade => `${fade} ${left}px ${top}px / ${width} ${height} no-repeat intersect`)]
  return { '--opus-scroll-fade-mask': layers.join(', ') }
})
</script>

<template>
  <div ref="element" class="opus-scroll-fade" :style="maskStyle">
    <slot />
  </div>
</template>

<style scoped>
/* Scrolling rewrites the mask on every frame; without inheritance only this element is restyled, not its content. */
@property --opus-scroll-fade-mask {
  syntax: "*";
  inherits: false;
}

.opus-scroll-fade {
  --opus-scroll-fade-mask: none;
  display: flow-root;
}

@media screen and (forced-colors: none) {
  .opus-scroll-fade:not(:has(:focus-visible)) {
    mask: var(--opus-scroll-fade-mask);
    mask-mode: alpha;
  }
}
</style>
