<script setup lang="ts">
import { CarouselViewport } from '@sectile/vue/carousel'
import { shallowRef, useTemplateRef, watch } from 'vue'
import { actionElement } from '../headless/action-source'

const props = defineProps<{ active: string | null; animateSize: boolean }>()
const viewport = useTemplateRef('viewport')
const blockSize = shallowRef<string>()
// Only a new slide moves the edge. When the slide on screen changes its size, the viewport has the new one at once.
const animated = shallowRef(false)

watch([() => actionElement(viewport.value), () => props.active, () => props.animateSize], ([element, active, animate], [, before], onCleanup) => {
  const view = element?.ownerDocument.defaultView
  if (!element || !view || !animate) {
    blockSize.value = undefined
    return
  }

  const slide = element.querySelector<HTMLElement>(':scope > [data-part="track"] > [data-part="slide"][data-state="active"]')
  if (!slide) {
    blockSize.value = '0px'
    return
  }

  const measure = (slides: boolean) => {
    const next = view.getComputedStyle(slide).blockSize
    if (next === blockSize.value) return
    animated.value = slides
    blockSize.value = next
  }
  measure(active !== before)
  if (!view.ResizeObserver) return
  const observer = new view.ResizeObserver(() => measure(false))
  observer.observe(slide, { box: 'border-box' })
  onCleanup(() => observer.disconnect())
}, { flush: 'post' })
</script>

<template>
  <CarouselViewport ref="viewport" :data-opus-carousel-fit="animateSize || undefined" :data-animated="animated || undefined"
    :style="blockSize ? { '--opus-carousel-block-size': blockSize } : undefined">
    <slot />
  </CarouselViewport>
</template>
