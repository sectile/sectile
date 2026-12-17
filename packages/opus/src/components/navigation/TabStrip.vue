<script setup lang="ts">
import { useHostDirection } from '@sectile/vue/host-provider'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch, type VNodeChild } from 'vue'
import { createResizeTargets } from '../../utils/element-resize'
import { useScrollArea } from '../scroll/scroll-area.controller'
import { controlRecipe, type ControlSize } from '../shared/control.style'
import { DownIcon, NextIcon, PreviousIcon, UpIcon } from '../shared/icons'
import { useMessages } from '../shared/opus.messages'
import { navigationMessages } from './navigation.messages'

export type TabsOverflow = 'scroll' | 'wrap'
export type TabsDistribute = 'start' | 'center' | 'end' | 'equal' | 'grow'
export type TabsVariant = 'underline' | 'soft'

const props = defineProps<{
  /** The axis the tabs run along. Everything else about the strip is the same in both. */
  orientation: 'horizontal' | 'vertical'
  overflow: TabsOverflow
  distribute: TabsDistribute
  variant: TabsVariant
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
const vertical = computed(() => props.orientation === 'vertical')
const overflowing = computed(() => {
  if (wraps.value) return false
  const { scrollWidth, width, scrollHeight, height } = area.state.value
  return vertical.value ? scrollHeight - height > 1 : scrollWidth - width > 1
})
// Physical edges: x is measured from the visual left in both directions.
const atLeft = computed(() => area.state.value.atEdge.left)
const atRight = computed(() => area.state.value.atEdge.right)
const atTop = computed(() => area.state.value.atEdge.top)
const atBottom = computed(() => area.state.value.atEdge.bottom)
const canGoBack = computed(() => overflowing.value && !(vertical.value ? atTop.value : rtl.value ? atRight.value : atLeft.value))
const canGoForward = computed(() => overflowing.value && !(vertical.value ? atBottom.value : rtl.value ? atLeft.value : atRight.value))

function reveal() {
  const selected = viewport.value?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
  area.scrollToElement(selected ?? null, { axis: props.orientation })
}

function showMore(step: -1 | 1) {
  const { width, height } = area.state.value
  if (vertical.value) area.scrollBy({ top: step * height * 0.75, behavior: 'smooth' })
  else area.scrollBy({ left: step * (rtl.value ? -1 : 1) * width * 0.75, behavior: 'smooth' })
}

// A mouse wheel moves a strip that only scrolls sideways, until the strip reaches its edge. A vertical strip already scrolls with it.
function onWheel(event: WheelEvent) {
  if (vertical.value || !overflowing.value || event.ctrlKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return
  // Wheel down moves toward the end of the strip, which is the left in right-to-left text.
  const left = event.deltaY * (rtl.value ? -1 : 1)
  if (left > 0 ? atRight.value : atLeft.value) return
  event.preventDefault()
  area.scrollBy({ left })
}

// `viewport` is a DOM element only where a DOM exists, so the list is one too. A reorder wrapper may sit between them.
function tabList() {
  return viewport.value?.querySelector<HTMLElement>('[data-part="list"]') ?? null
}

/**
 * Wrapped tabs form rows. The row holding the selected tab goes last, next to the panel, and each row keeps its tabs:
 * the rows are measured in their natural order, then `order` and a forced break after every row but the last hold them.
 */
function arrange() {
  const list = tabList()
  if (!list) return
  // A tab with content beside it (a close button) sits in an item, and the item is what flows and wraps.
  const tabs = Array.from(list.querySelectorAll<HTMLElement>(':scope > [role="tab"], :scope > .opus-tabs__item'))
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
  // A row of a horizontal strip is a column of a vertical one; the selected one goes last, next to the panel.
  const rows: HTMLElement[][] = []
  let line = Number.NaN
  for (const tab of tabs) {
    const offset = vertical.value ? tab.offsetLeft : tab.offsetTop
    if (offset !== line) {
      rows.push([])
      line = offset
    }
    rows[rows.length - 1]?.push(tab)
  }
  const selected = rows.findIndex(row => row.some(tab => tab.matches('[aria-selected="true"]') || tab.querySelector('[aria-selected="true"]')))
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
const mark = shallowRef<{ left: number; top: number; width: number; height: number } | null>(null)
const animated = ref(false)
const resize = createResizeTargets(place)

function place() {
  const list = tabList()
  const tab = list?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
  // The rule spans the whole item, so content beside the tab (a close button) sits over the rule too.
  const selected = tab?.closest<HTMLElement>('.opus-tabs__item') ?? tab
  if (!viewport.value || !list || !selected) {
    mark.value = null
    resize.disconnect()
    return
  }
  resize.setTargets([viewport.value, list, selected])
  // The rule runs along the selected tab's edge toward the panel: its bottom in a horizontal strip, its end in a vertical one.
  const next = vertical.value
    ? { left: 0, top: selected.offsetTop, width: 0, height: selected.offsetHeight }
    : { left: selected.offsetLeft, top: selected.offsetTop + selected.offsetHeight, width: selected.offsetWidth, height: 0 }
  const current = mark.value
  if (!current || current.left !== next.left || current.top !== next.top || current.width !== next.width || current.height !== next.height) mark.value = next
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

// A tab that goes away (a close button beside it removes it) takes focus with it; the selected tab receives it instead.
const bar = useTemplateRef<HTMLDivElement>('bar')
function onFocusOut(event: FocusEvent) {
  const gone = event.target
  // Only a tab or what sits beside one is recovered; a scroll button that vanishes at the end of the strip is not.
  if (event.relatedTarget || !(gone instanceof Element) || !gone.closest('[role="tab"], .opus-tabs__item')) return
  // An element on its way out blurs before it leaves the DOM. If it then leaves and nothing took the focus, the selected
  // tab does. A click on empty page also blurs, but leaves the element in place, so nothing moves.
  const frame = bar.value
  if (!frame) return
  const watcher = new MutationObserver(() => {
    if (gone.isConnected) return
    watcher.disconnect()
    clearTimeout(timer)
    if (gone.ownerDocument.activeElement === gone.ownerDocument.body) {
      frame.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus()
    }
  })
  const timer = setTimeout(() => watcher.disconnect(), 1000)
  watcher.observe(frame, { childList: true, subtree: true })
}
// Distribution moves the tabs without resizing them, so no size observer would notice it.
watch([() => props.orientation, () => props.overflow, () => props.distribute, () => props.count, () => area.state.value.width], () => {
  arrange()
  place()
}, { flush: 'post' })
</script>

<template>
  <div ref="bar" class="opus-tabs__bar" @focusout="onFocusOut" :data-orientation="orientation" :data-overflow="overflow" :data-distribute="distribute"
    :data-variant="variant" :data-indicator="mark ? '' : undefined" :dir="direction" v-bind="size && controlRecipe({ size }).root">
    <div v-if="$slots['start']" class="opus-tabs__start"><slot name="start" /></div>
    <div class="opus-tabs__strip">
      <button v-if="scrollButtons && canGoBack" type="button" class="opus-tabs__navigator" data-edge="start"
        :aria-label="messages.previousTab" tabindex="-1" @click="showMore(-1)">
        <UpIcon v-if="vertical" aria-hidden="true" />
        <PreviousIcon v-else aria-hidden="true" />
      </button>
      <div ref="viewport" class="opus-tabs__viewport"
        :data-fade-left="(!vertical && overflowing && !atLeft) || undefined" :data-fade-right="(!vertical && overflowing && !atRight) || undefined"
        :data-fade-top="(vertical && overflowing && !atTop) || undefined" :data-fade-bottom="(vertical && overflowing && !atBottom) || undefined"
        @wheel="onWheel">
        <slot />
        <span v-if="mark" class="opus-tabs__indicator" :data-animated="animated || undefined" aria-hidden="true"
          :style="vertical ? { top: `${mark.top}px`, blockSize: `${mark.height}px` }
            : { left: `${mark.left}px`, top: `${mark.top}px`, width: `${mark.width}px` }" />
      </div>
      <button v-if="scrollButtons && canGoForward" type="button" class="opus-tabs__navigator" data-edge="end"
        :aria-label="messages.nextTab" tabindex="-1" @click="showMore(1)">
        <DownIcon v-if="vertical" aria-hidden="true" />
        <NextIcon v-else aria-hidden="true" />
      </button>
    </div>
    <div v-if="$slots['end']" class="opus-tabs__end"><slot name="end" /></div>
  </div>
</template>
