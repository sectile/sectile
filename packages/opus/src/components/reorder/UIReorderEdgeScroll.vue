<script setup lang="ts" generic="ID extends string">
import type { ReorderInteractionSnapshot as ReorderInteraction } from '@sectile/vue/reorder'
import { computed, watchEffect } from 'vue'

const props = defineProps<{
  /** The element that scrolls. A board whose columns scroll on their own takes one part per column. */
  viewport: HTMLElement | null
  interaction: ReorderInteraction<ID>
  refreshDropTarget: () => void
}>()

const edgeSize = 28
const outsideTolerance = 16
const maximumStep = 12

// A drop target that changes under a resting pointer publishes a new interaction, which must not restart the frame.
const point = computed(() => props.interaction.input === 'pointer' ? props.interaction.clientPoint : null)
const x = computed(() => point.value?.x)
const y = computed(() => point.value?.y)

/** Pixels to scroll in one frame: more of them the closer the pointer is to the edge, none away from it. */
function edgeStep(position: number, start: number, end: number): number {
  if (position < start || position > end) return 0
  const edge = Math.min(edgeSize, (end - start) / 3)
  const depth = position < start + edge ? position - start - edge : Math.max(0, position - end + edge)
  return Math.sign(depth) * Math.min(maximumStep, Math.max(1, Math.abs(depth) / 2))
}

function isNear(position: number, start: number, end: number): boolean {
  return position >= start - outsideTolerance && position <= end + outsideTolerance
}

watchEffect((onCleanup) => {
  const { viewport } = props
  const pointerX = x.value, pointerY = y.value
  if (!viewport || pointerX === undefined || pointerY === undefined) return

  let frame: number
  const scroll = () => {
    const bounds = viewport.getBoundingClientRect()
    let left = isNear(pointerY, bounds.top, bounds.bottom) ? edgeStep(pointerX, bounds.left, bounds.right) : 0
    let top = isNear(pointerX, bounds.left, bounds.right) ? edgeStep(pointerY, bounds.top, bounds.bottom) : 0
    if (left === 0 && top === 0) return
    // An axis that only clips its content can be scrolled by a script as well, so the style decides.
    const { overflowX, overflowY } = getComputedStyle(viewport)
    if (overflowX !== 'auto' && overflowX !== 'scroll') left = 0
    if (overflowY !== 'auto' && overflowY !== 'scroll') top = 0
    const { scrollLeft, scrollTop } = viewport
    viewport.scrollBy({ left, top, behavior: 'instant' })
    if (viewport.scrollLeft === scrollLeft && viewport.scrollTop === scrollTop) return
    props.refreshDropTarget()
    frame = requestAnimationFrame(scroll)
  }
  frame = requestAnimationFrame(scroll)
  onCleanup(() => cancelAnimationFrame(frame))
}, { flush: 'post' })
</script>

<template>{{ null }}</template>
