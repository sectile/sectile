<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { createResizeTargets } from '../../utils/element-resize'

/**
 * The selected tab's mark in a vertical list: one rule along the list's inline end that slides between tabs, as the
 * underline does in a horizontal bar. It is a child of the list, which positions it. Until it is measured, the selected
 * tab draws its own rule.
 */
const props = defineProps<{ active: string | undefined }>()
const root = useTemplateRef<HTMLElement>('root')
const mark = shallowRef<{ top: number; height: number } | null>(null)
const animated = ref(false)
const resize = createResizeTargets(place)

function place() {
  const list = root.value?.parentElement
  const selected = list?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
  if (!list || !selected) {
    mark.value = null
    resize.disconnect()
    return
  }
  resize.setTargets([list, selected])
  const next = { top: selected.offsetTop, height: selected.offsetHeight }
  const current = mark.value
  if (!current || current.top !== next.top || current.height !== next.height) mark.value = next
}

onMounted(() => {
  place()
  // The first placement must not slide in from nowhere.
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => { animated.value = true })
})
onBeforeUnmount(resize.disconnect)
watch(() => props.active, place, { flush: 'post' })
</script>

<template>
  <span ref="root" class="opus-tabs__rail-indicator" :data-ready="mark ? '' : undefined" :data-animated="animated || undefined"
    aria-hidden="true" :style="mark ? { top: `${mark.top}px`, blockSize: `${mark.height}px` } : undefined" />
</template>
