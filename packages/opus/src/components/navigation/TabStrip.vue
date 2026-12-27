<script setup lang="ts">
import { useHostDirection } from '@sectile/vue/host-provider'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch, type VNodeChild } from 'vue'
import { isMotionEnabled } from '../../styles/css-duration'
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
  /** The tab values in order, joined, so the strip arranges and marks again when tabs come, go or move. */
  order: string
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

const strip = useTemplateRef<HTMLDivElement>('strip')

/** Brings the selected tab, with the content beside it, into view and clear of the faded edge and any scroll button over it. */
function reveal() {
  const node = viewport.value
  const tab = node?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
  const selected = tab?.closest<HTMLElement>('.opus-tabs__item') ?? tab
  if (!node || !selected) return
  area.scrollToElement(selected, { axis: props.orientation })
  if (!overflowing.value) return
  const button = strip.value?.querySelector<HTMLElement>('.opus-tabs__navigator')
  const style = getComputedStyle(node)
  const padding = Number.parseFloat(vertical.value ? style.scrollPaddingTop : style.scrollPaddingLeft) || 0
  const inset = Math.max(padding, button ? (vertical.value ? button.offsetHeight : button.offsetWidth) : 0)
  if (!inset) return
  const frame = node.getBoundingClientRect()
  const box = selected.getBoundingClientRect()
  const [start, end, low, high] = vertical.value
    ? [box.top, box.bottom, frame.top + inset, frame.bottom - inset]
    : [box.left, box.right, frame.left + inset, frame.right - inset]
  // The item is never larger than the room between the buttons in practice; if it is, its start stays in view.
  const shift = start < low ? start - low : end > high ? Math.min(end - high, start - low) : 0
  if (shift) area.scrollBy(vertical.value ? { top: shift } : { left: shift })
}

function showMore(step: -1 | 1) {
  const { width, height } = area.state.value
  // Less motion, from the reader or the author, gets the jump without the glide.
  const behavior = strip.value && !isMotionEnabled(strip.value) ? 'instant' : 'smooth'
  if (vertical.value) area.scrollBy({ top: step * height * 0.75, behavior })
  else area.scrollBy({ left: step * (rtl.value ? -1 : 1) * width * 0.75, behavior })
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

/** What flows and wraps in a list: its tabs, or the items that hold a tab with content beside it (a close button). */
function flowItems(list: HTMLElement) {
  return Array.from(list.querySelectorAll<HTMLElement>(':scope > [role="tab"], :scope > .opus-tabs__item'))
}

/**
 * Wrapped tabs form rows. The row holding the selected tab goes last, next to the panel, and each row keeps its tabs:
 * the rows are measured in their natural order, then `order` and a forced break after every row but the last hold them.
 */
function arrange() {
  const list = tabList()
  if (!list) return
  const tabs = flowItems(list)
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
  // Without breaks, moved rows would flow into each other. Reorderable tabs have none, since every child of their list
  // is a tab that can move, so their rows keep the natural order.
  if (!wraps.value || !list.querySelector(':scope > .opus-tabs__break')) return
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
// Only a new selection slides the rule. When its tab moves for another reason, the rule is at the new place at once.
const animated = ref(false)
const resize = createResizeTargets(() => {
  // The first rows are there with the strip. Later ones, as after a label that grows, change the height the observer
  // has just told, so they wait for the next frame.
  if (wraps.value && mark.value) arranging ??= requestAnimationFrame(() => {
    arranging = undefined
    arrange()
    place(false)
  })
  else arrange()
  place(false)
})
let arranging: number | undefined

function place(slides: boolean) {
  const list = tabList()
  const tab = list?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
  // The rule spans the whole item, so content beside the tab (a close button) sits over the rule too.
  const selected = tab?.closest<HTMLElement>('.opus-tabs__item') ?? tab
  if (!viewport.value || !list || !selected) {
    mark.value = null
    resize.disconnect()
    return
  }
  // A tab that changes its size moves the ones after it, which keep theirs.
  resize.setTargets([viewport.value, list, ...flowItems(list)])
  // Closed overlays keep a strip without a layout. Its rule has no place until the strip shows again.
  if (!selected.offsetWidth) {
    mark.value = null
    return
  }
  // The rule runs along the selected tab's edge toward the panel: its bottom in a horizontal strip, its end in a vertical one.
  const next = vertical.value
    ? { left: 0, top: selected.offsetTop, width: 0, height: selected.offsetHeight }
    : { left: selected.offsetLeft, top: selected.offsetTop + selected.offsetHeight, width: selected.offsetWidth, height: 0 }
  const current = mark.value
  if (current && current.left === next.left && current.top === next.top && current.width === next.width && current.height === next.height) return
  animated.value = slides && current !== null
  mark.value = next
}

function update() {
  reveal()
  arrange()
  place(true)
}

onMounted(update)
watch(() => props.active, update, { flush: 'post' })

/*
 * A tab that goes away (a close button beside it removes it) takes focus with it; the selected tab receives it instead.
 * Browsers differ on removal: some blur the element first, others drop focus to the body silently. So while focus is on
 * a tab or what sits beside one, the bar is watched for that element leaving with nothing else focused.
 */
const bar = useTemplateRef<HTMLDivElement>('bar')
let focused: Element | null = null
let watcher: MutationObserver | null = null
let expiry: ReturnType<typeof setTimeout> | undefined

function stopWatching() {
  watcher?.disconnect()
  watcher = null
  clearTimeout(expiry)
  expiry = undefined
  focused = null
}

function onFocusIn(event: FocusEvent) {
  stopWatching()
  const target = event.target
  const frame = bar.value
  // A scroll button that vanishes at the end of the strip is not recovered, only a tab or what sits beside one.
  if (!frame || typeof MutationObserver === 'undefined' || !(target instanceof Element) || !target.closest('[role="tab"], .opus-tabs__item')) return
  focused = target
  watcher = new MutationObserver(() => {
    const gone = focused
    if (!gone || gone.isConnected) return
    const active = gone.ownerDocument.activeElement
    stopWatching()
    if (active === null || active === gone.ownerDocument.body) frame.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus()
  })
  watcher.observe(frame, { childList: true, subtree: true })
}

function onFocusOut(event: FocusEvent) {
  if (!watcher) return
  if (event.relatedTarget) {
    stopWatching()
    return
  }
  // Focus went nowhere: the element is about to leave, or the reader clicked an empty part of the page. A removal
  // follows at once; a click leaves the element in place, and the watch ends.
  clearTimeout(expiry)
  expiry = setTimeout(stopWatching, 1000)
}

onBeforeUnmount(() => {
  resize.disconnect()
  if (arranging !== undefined) cancelAnimationFrame(arranging)
  stopWatching()
})

// Distribution and a new order move the tabs without resizing them, so no size observer would notice either.
watch([() => props.orientation, () => props.overflow, () => props.distribute, () => props.order], () => {
  arrange()
  place(false)
}, { flush: 'post' })
</script>

<template>
  <div ref="bar" class="opus-tabs__bar" @focusin="onFocusIn" @focusout="onFocusOut" :data-orientation="orientation" :data-overflow="overflow" :data-distribute="distribute"
    :data-variant="variant" :data-indicator="mark ? '' : undefined" :dir="direction" v-bind="size && controlRecipe({ size }).root">
    <div v-if="$slots['start']" class="opus-tabs__start"><slot name="start" /></div>
    <div ref="strip" class="opus-tabs__strip">
      <!-- A scroll button never takes focus, so its leaving at the strip's edge cannot drop focus to the page. -->
      <button v-if="scrollButtons && canGoBack" type="button" class="opus-tabs__navigator" data-edge="start"
        :aria-label="messages.previousTab" tabindex="-1" @mousedown.prevent @click="showMore(-1)">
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
        :aria-label="messages.nextTab" tabindex="-1" @mousedown.prevent @click="showMore(1)">
        <DownIcon v-if="vertical" aria-hidden="true" />
        <NextIcon v-else aria-hidden="true" />
      </button>
    </div>
    <div v-if="$slots['end']" class="opus-tabs__end"><slot name="end" /></div>
  </div>
</template>
