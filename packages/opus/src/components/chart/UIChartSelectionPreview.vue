<script setup lang="ts">
import type { ChartRootSlotProps } from '@sectile/vue/chart'
import { inject, onMounted, onUnmounted, shallowRef, useTemplateRef, watch } from 'vue'
import { clientRectToLocal, elementPositioningFrame } from '../../utils/element-geometry'
import { chartPointerNavigationKey } from './chart.navigation'

const props = defineProps<{ scope: ChartRootSlotProps }>()
const pointerNavigation = inject(chartPointerNavigationKey, undefined)
const preview = useTemplateRef<HTMLDivElement>('preview')
const bounds = shallowRef<{ translate: string; width: string; height: string }>()
let host: HTMLElement | null = null
let clearFrame: number | undefined

function clear() {
  bounds.value = undefined
  if (clearFrame !== undefined) host?.ownerDocument.defaultView?.cancelAnimationFrame(clearFrame)
  clearFrame = undefined
}

function clearAfterPaint() {
  if (!bounds.value || clearFrame !== undefined) return
  const view = host?.ownerDocument.defaultView
  if (!view) return clear()
  // Keep the preview until the chart has painted the committed selection.
  clearFrame = view.requestAnimationFrame(() => {
    clearFrame = undefined
    clear()
  })
}

// The DOM chart owns the drag and publishes its pending region in viewport coordinates.
watch(() => pointerNavigation?.value, (next, previous) => {
  if (next?.mode === 'select' && next.region) {
    if (clearFrame !== undefined) clear()
    const viewport = props.scope.projection?.viewport
    const canvas = host?.querySelector<HTMLCanvasElement>('[data-scope="chart"][data-part="renderer"]')
    const hostFrame = host && elementPositioningFrame(host)
    if (!viewport || !canvas || !hostFrame || !(viewport.width > 0) || !(viewport.height > 0)) {
      bounds.value = undefined
      return
    }
    const plotBox = clientRectToLocal(hostFrame, canvas.getBoundingClientRect())
    const scaleX = plotBox.width / viewport.width
    const scaleY = plotBox.height / viewport.height
    const { x, y, width, height } = next.region
    bounds.value = {
      translate: `${plotBox.x + x * scaleX}px ${plotBox.y + y * scaleY}px`,
      width: `${width * scaleX}px`,
      height: `${height * scaleY}px`,
    }
  } else if (!next && previous?.mode === 'select') clearAfterPaint()
  else clear()
}, { flush: 'sync' })

onMounted(() => {
  host = preview.value?.parentElement ?? null
})

onUnmounted(clear)
</script>

<template>
  <div ref="preview" class="opus-chart-selection-preview" aria-hidden="true" :hidden="!bounds" :style="bounds" />
</template>
