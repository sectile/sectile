<script setup lang="ts">
import { useHostDirection } from '@sectile/vue/host-provider'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch, type VNodeChild } from 'vue'
import { createResizeTargets } from '../../utils/element-resize'
import { useScrollArea } from '../scroll/scroll-area.controller'
import { controlRecipe, type ControlSize } from '../shared/control.style'
import { NextIcon, PreviousIcon } from '../shared/icons'
import { useMessages } from '../shared/opus.messages'
import { navigationMessages } from './navigation.messages'

export type TabsOverflow = 'scroll' | 'wrap'
export type TabsDistribute = 'start' | 'center' | 'end' | 'equal' | 'grow'

const props = defineProps<{
  overflow: TabsOverflow
  distribute: TabsDistribute
  scrollButtons: boolean
  /** Value of the selected tab, which the strip keeps in view. */
  active: string
  /** Number of tabs, so the strip arranges rows again when tabs come or go. */
  count: number
  size?: ControlSize | undefined
}>()
defineSlots<{ default(): VNodeChild; start?(): VNodeChild; end?(): VNodeChild }>()

const direction = useHostDirection()
const messages = useMessages('navigation', navigationMessages)
const viewportRef = useTemplateRef<HTMLDivElement>('viewport')
// Only a DOM element is measured; a renderer without a DOM still renders the strip.
const viewport = computed(() => typeof HTMLElement !== 'undefined' && viewportRef.value instanceof HTMLElement ? viewportRef.value : null)
const area = useScrollArea(viewport)
const rtl = computed(() => direction.value === 'rtl')
const wraps = computed(() => props.overflow === 'wrap')
const overflowing = computed(() => !wraps.value && area.state.value.scrollWidth - area.state.value.width > 1)
// Physical edges: x is measured from the visual left in both directions.
const atLeft = computed(() => area.state.value.atEdge.left)
const atRight = computed(() => area.state.value.atEdge.right)
const canGoBack = computed(() => overflowing.value && !(rtl.value ? atRight.value : atLeft.value))
const canGoForward = computed(() => overflowing.value && !(rtl.value ? atLeft.value : atRight.value))

function reveal() {
  const selected = viewport.value?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
  area.scrollToElement(selected ?? null, { axis: 'horizontal' })
}

function showMore(step: -1 | 1) {
  const { width } = area.state.value
  area.scrollBy({ left: step * (rtl.value ? -1 : 1) * width * 0.75, behavior: 'smooth' })
}

// A mouse wheel moves a strip that only scrolls sideways, until the strip reaches its edge.
function onWheel(event: WheelEvent) {
  if (!overflowing.value || event.ctrlKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return
  // Wheel down moves toward the end of the strip, which is the left in right-to-left text.
  const left = event.deltaY * (rtl.value ? -1 : 1)
  if (left > 0 ? atRight.value : atLeft.value) return
  event.preventDefault()
  area.scrollBy({ left })
}

/**
 * Wrapped tabs form rows. The row holding the selected tab goes last, next to the panel, and each row keeps its tabs:
 * the rows are measured in their natural order, then `order` and a forced break after every row but the last hold them.
 */
function arrange() {
  const list = viewport.value?.firstElementChild
  // `viewport` is a DOM element only where a DOM exists, so its child is one too.
  if (!list) return
  const tabs = Array.from(list.querySelectorAll<HTMLElement>(':scope > [role="tab"]'))
  const breakAfter = (tab: HTMLElement) => {
    const next = tab.nextElementSibling
    return next instanceof HTMLElement && next.classList.contains('opus-tabs__break') ? next : null
  }
  // Back to the natural order, so the rows are measured as the tabs flow.
  for (const tab of tabs) {
    tab.style.removeProperty('order')
    const line = breakAfter(tab)
    line?.style.removeProperty('order')
    if (line) delete line.dataset['break']
  }
  if (!wraps.value) return
  const rows: HTMLElement[][] = []
  let top = Number.NaN
  for (const tab of tabs) {
    if (tab.offsetTop !== top) {
      rows.push([])
      top = tab.offsetTop
    }
    rows[rows.length - 1]?.push(tab)
  }
  const selected = rows.findIndex(row => row.some(tab => tab.getAttribute('aria-selected') === 'true'))
  const last = selected < 0 ? rows.length - 1 : selected
  rows.forEach((row, index) => {
    const order = String(index === selected ? rows.length : index)
    row.forEach((tab, position) => {
      tab.style.order = order
      const line = breakAfter(tab)
      if (!line) return
      line.style.order = order
      if (position === row.length - 1 && index !== last) line.dataset['break'] = ''
      else delete line.dataset['break']
    })
  })
}

/**
 * The selected tab's underline is one mark inside the scrolling viewport, so it slides between tabs and scrolls with them.
 * Until it is measured, the selected tab draws its own underline.
 */
const mark = shallowRef<{ left: number; top: number; width: number } | null>(null)
const animated = ref(false)
const resize = createResizeTargets(place)

function place() {
  const list = viewport.value?.firstElementChild
  const selected = list?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
  if (!viewport.value || !list || !selected) {
    mark.value = null
    resize.disconnect()
    return
  }
  resize.setTargets([viewport.value, list, selected])
  const next = { left: selected.offsetLeft, top: selected.offsetTop + selected.offsetHeight, width: selected.offsetWidth }
  const current = mark.value
  if (!current || current.left !== next.left || current.top !== next.top || current.width !== next.width) mark.value = next
}

function update() {
  reveal()
  arrange()
  place()
}

onMounted(() => {
  update()
  // The first placement must not slide in from nowhere.
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => { animated.value = true })
})
onBeforeUnmount(resize.disconnect)
watch(() => props.active, update, { flush: 'post' })
// Distribution moves the tabs without resizing them, so no size observer would notice it.
watch([() => props.overflow, () => props.distribute, () => props.count, () => area.state.value.width], () => {
  arrange()
  place()
}, { flush: 'post' })
</script>

<template>
  <div class="opus-tabs__bar" :data-overflow="overflow" :data-distribute="distribute" :data-indicator="mark ? '' : undefined"
    :dir="direction" v-bind="size && controlRecipe({ size }).root">
    <div v-if="$slots['start']" class="opus-tabs__start"><slot name="start" /></div>
    <div class="opus-tabs__strip">
      <button v-if="scrollButtons && canGoBack" type="button" class="opus-tabs__navigator" data-edge="start"
        :aria-label="messages.previousTab" tabindex="-1" @click="showMore(-1)">
        <PreviousIcon aria-hidden="true" />
      </button>
      <div ref="viewport" class="opus-tabs__viewport" :data-fade-left="(overflowing && !atLeft) || undefined"
        :data-fade-right="(overflowing && !atRight) || undefined" @wheel="onWheel">
        <slot />
        <span v-if="mark" class="opus-tabs__indicator" :data-animated="animated || undefined" aria-hidden="true"
          :style="{ left: `${mark.left}px`, top: `${mark.top}px`, width: `${mark.width}px` }" />
      </div>
      <button v-if="scrollButtons && canGoForward" type="button" class="opus-tabs__navigator" data-edge="end"
        :aria-label="messages.nextTab" tabindex="-1" @click="showMore(1)">
        <NextIcon aria-hidden="true" />
      </button>
    </div>
    <div v-if="$slots['end']" class="opus-tabs__end"><slot name="end" /></div>
  </div>
</template>
