<script setup lang="ts">
import { useHostDirection } from '@sectile/vue/host-provider'
import { computed, onMounted, useTemplateRef, watch, type VNodeChild } from 'vue'
import { useScrollArea } from '../scroll/scroll-area.controller'
import { controlRecipe, type ControlSize } from '../shared/control.style'
import { NextIcon, PreviousIcon } from '../shared/icons'
import { useMessages } from '../shared/opus.messages'
import { navigationMessages } from './navigation.messages'

export type TabsOverflow = 'scroll' | 'buttons' | 'wrap'
export type TabsAlign = 'start' | 'center' | 'end'

const props = defineProps<{
  overflow: TabsOverflow
  align: TabsAlign
  /** Value of the selected tab, which the strip keeps in view. */
  active: string
  size?: ControlSize | undefined
}>()
defineSlots<{ default(): VNodeChild; start?(): VNodeChild; actions?(): VNodeChild }>()

const direction = useHostDirection()
const messages = useMessages('navigation', navigationMessages)
const viewportRef = useTemplateRef<HTMLDivElement>('viewport')
// Only a DOM element is measured; a renderer without a DOM still renders the strip.
const viewport = computed(() => typeof HTMLElement !== 'undefined' && viewportRef.value instanceof HTMLElement ? viewportRef.value : null)
const area = useScrollArea(viewport)
const rtl = computed(() => direction.value === 'rtl')
const scrolls = computed(() => props.overflow !== 'wrap')
const overflowing = computed(() => scrolls.value && area.state.value.scrollWidth - area.state.value.width > 1)
// Physical edges: x is measured from the visual left in both directions.
const atStart = computed(() => area.state.value.atEdge[rtl.value ? 'right' : 'left'])
const atEnd = computed(() => area.state.value.atEdge[rtl.value ? 'left' : 'right'])
const fadeLeft = computed(() => props.overflow === 'scroll' && overflowing.value && !area.state.value.atEdge.left)
const fadeRight = computed(() => props.overflow === 'scroll' && overflowing.value && !area.state.value.atEdge.right)

function reveal() {
  const selected = viewport.value?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
  area.scrollToElement(selected ?? null, { axis: 'horizontal' })
}

onMounted(reveal)
watch(() => props.active, reveal, { flush: 'post' })

function showMore(step: -1 | 1) {
  const { width } = area.state.value
  area.scrollBy({ left: step * (rtl.value ? -1 : 1) * width * 0.75, behavior: 'smooth' })
}

// A mouse wheel moves a strip that only scrolls sideways, until the strip reaches its edge.
function onWheel(event: WheelEvent) {
  if (!overflowing.value || event.ctrlKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return
  const { atEdge } = area.state.value
  // Wheel down moves toward the end of the strip, which is the left in right-to-left text.
  const left = event.deltaY * (rtl.value ? -1 : 1)
  if (left > 0 ? atEdge.right : atEdge.left) return
  event.preventDefault()
  area.scrollBy({ left })
}
</script>

<template>
  <div class="opus-tabs__bar" :data-overflow="overflow" :data-align="align" :dir="direction" v-bind="size && controlRecipe({ size }).root">
    <div v-if="$slots['start']" class="opus-tabs__start"><slot name="start" /></div>
    <div class="opus-tabs__strip">
      <button v-if="overflow === 'buttons' && overflowing" type="button" class="opus-tabs__navigator"
        :aria-label="messages.previousTab" :aria-disabled="atStart" tabindex="-1" @click="atStart || showMore(-1)">
        <PreviousIcon aria-hidden="true" />
      </button>
      <div ref="viewport" class="opus-tabs__viewport" :data-fade-left="fadeLeft || undefined" :data-fade-right="fadeRight || undefined"
        @wheel="onWheel">
        <slot />
      </div>
      <button v-if="overflow === 'buttons' && overflowing" type="button" class="opus-tabs__navigator"
        :aria-label="messages.nextTab" :aria-disabled="atEnd" tabindex="-1" @click="atEnd || showMore(1)">
        <NextIcon aria-hidden="true" />
      </button>
    </div>
    <div v-if="$slots['actions']" class="opus-tabs__actions"><slot name="actions" /></div>
  </div>
</template>
