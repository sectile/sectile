<script setup lang="ts">
import { CloseIcon, NextIcon, PreviousIcon } from '../shared/icons'
import { useHostDirection } from '@sectile/vue/host-provider'
import { TabsList, TabsTrigger } from '@sectile/vue/tabs'
import { computed, defineComponent, h, nextTick, ref, shallowRef, useTemplateRef, watch, watchEffect, type Component, type PropType, type VNodeChild } from 'vue'
import { defineComponentHandlers } from '../../component-handlers'
import { isCompositionKey } from '../../utils/composition-key'
import { clientRectToLocal, elementViewportFrame } from '../../utils/element-geometry'
import { captureFocus } from '../../utils/focus-restoration'
import { controlRecipe, type ControlSize } from '../shared/control.style'
import { useMessages } from '../shared/opus.messages'
import { navigationMessages } from './navigation.messages'
import { SequenceReorderHandle as UISequenceReorderHandle } from '@sectile/vue/reorder'
import UIReorderFeedback from '../reorder/UIReorderFeedback.vue'
import UIReorderGroup from '../reorder/UIReorderGroup.vue'
import UISequenceReorder from '../reorder/UISequenceReorder.vue'
import { UISequenceReorderItem } from '../reorder/reorder-item'
import ReorderEdgeScroll from '../reorder/ReorderEdgeScroll.vue'
import { horizontalScrollOffset, isAtScrollEdge } from '../scroll/scroll-area.controller'
import UIItemIcon from '../shared/UIItemIcon.vue'
import UIOverflowText from '../overflow-text/UIOverflowText.vue'

type Tab = { value: string; label: string; icon?: Component; closeLabel?: string }
const props = defineProps<{
  items: readonly Tab[]
  active: string
  label?: string | undefined
  size?: ControlSize | undefined
  disabledItems: readonly string[]
  disabled: boolean
  readonly: boolean
  onClose?: ((value: string) => void) | undefined
  onReorder?: ((values: readonly string[]) => void) | undefined
}>()
defineSlots<{ actions?(state: { disabled: boolean; readonly: boolean }): VNodeChild }>()

const DirectTrigger = defineComponent({
  inheritAttrs: false,
  setup(_, { slots }) { return () => slots['default']?.() },
})
const TabPreview = defineComponent({
  props: {
    item: Object as PropType<Tab | undefined>,
    active: Boolean,
    closable: Boolean,
  },
  setup(props) {
    return () => {
      const item = props.item
      if (!item) return null
      return [
        h('span', { class: 'opus-document-tabs__trigger opus-document-tabs__visual', 'data-active': props.active || undefined }, [
          item.icon && h(UIItemIcon, { icon: item.icon }),
          h(UIOverflowText, { class: 'opus-document-tabs__label', text: item.label, disabled: true }),
        ]),
        props.closable && item.closeLabel && h('span', { class: 'opus-document-tabs__control' }, [h(CloseIcon)]),
      ]
    }
  },
})

const header = useTemplateRef<HTMLDivElement>('header')
const navigation = useTemplateRef<HTMLDivElement>('navigation')
const viewport = useTemplateRef<HTMLDivElement>('viewport')
const values = computed(() => props.items.map(item => item.value))
const tabsById = computed(() => new Map(props.items.map(item => [item.value, item])))
const locked = computed(() => props.disabled || props.readonly)
const canReorder = computed(() => !!props.onReorder && !locked.value)
const disabledItems = computed(() => new Set(props.disabledItems))
const direction = useHostDirection()
const messages = useMessages('navigation', navigationMessages)
const axis = computed(() => direction.value === 'rtl' ? -1 : 1)
// The press point anchors the lifted tab; a drag starts only after the pointer travels along the strip.
const pointerOrigin = shallowRef<{ x: number; y: number }>()
// A pointer released well above or below the strip cancels the move.
let dropAllowed = true
const overflowing = ref(false)
const canGoBack = ref(false)
const canGoForward = ref(false)

function tabElements() {
  return Array.from(viewport.value?.querySelectorAll<HTMLElement>('[data-document-tab]') ?? [])
}

function findTab(value: string) {
  return tabElements().find(tab => tab.dataset['documentTab'] === value)
}

function revealTab(tab: HTMLElement, area: HTMLDivElement) {
  const frame = elementViewportFrame(area)
  if (!frame) return
  const { x, width } = clientRectToLocal(frame, tab.getBoundingClientRect())
  const overflow = x + width - area.clientWidth
  if (x < 0) area.scrollLeft += x
  else if (overflow > 0) area.scrollLeft += overflow
}

function measureNavigation() {
  const area = viewport.value
  if (!area || !navigation.value) return
  overflowing.value = !isAtScrollEdge((area.firstElementChild?.scrollWidth ?? 0) - navigation.value.clientWidth)
  const maximum = Math.max(0, area.scrollWidth - area.clientWidth)
  const rtl = direction.value === 'rtl'
  const left = horizontalScrollOffset(area.scrollLeft, maximum, rtl)
  const start = rtl ? maximum - left : left
  canGoBack.value = !isAtScrollEdge(start)
  canGoForward.value = !isAtScrollEdge(maximum - start)
}

watchEffect((onCleanup) => {
  const area = viewport.value
  const frame = navigation.value
  if (!area || !frame) return
  const list = props.items.length ? area.firstElementChild : null
  const observer = new ResizeObserver(measureNavigation)
  observer.observe(frame)
  observer.observe(area)
  if (list) observer.observe(list)
  measureNavigation()
  onCleanup(() => observer.disconnect())
}, { flush: 'post' })

function showNextTab(step: -1 | 1) {
  const area = viewport.value
  if (!area || !(step === -1 ? canGoBack.value : canGoForward.value)) return
  const frame = elementViewportFrame(area)
  if (!frame) return
  const fromLeft = step * axis.value === -1
  const width = area.clientWidth
  const tabs = tabElements()
  if (step === -1) tabs.reverse()
  const next = tabs.map(tab => {
    const box = clientRectToLocal(frame, tab.getBoundingClientRect())
    return fromLeft ? box.x : box.x + box.width - width
  }).find(offset => offset * step * axis.value > 1)
  if (next !== undefined) area.scrollLeft += next
  else area.scrollLeft = step === -1 ? 0 : axis.value * (area.scrollWidth - area.clientWidth)
  measureNavigation()
}

const reorderHandlers = defineComponentHandlers(UISequenceReorder, {
  'update:items'(order) {
    if (dropAllowed) props.onReorder?.(order)
  },
  interactionChange({ type, interaction: { input, clientPoint } }) {
    if (type === 'start') pointerOrigin.value = input === 'pointer' && clientPoint ? { ...clientPoint } : undefined
    if (input !== 'pointer' || !clientPoint) dropAllowed = true
    else {
      const bounds = viewport.value?.getBoundingClientRect()
      dropAllowed = !bounds || (clientPoint.x >= bounds.left && clientPoint.x <= bounds.right
        && clientPoint.y >= bounds.top - 16 && clientPoint.y <= bounds.bottom + 16)
    }
  },
})

function closeWithKeyboard(event: KeyboardEvent, item: Tab) {
  if (event.defaultPrevented || isCompositionKey(event) || event.repeat || event.key !== 'Delete'
    || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
    || locked.value || disabledItems.value.has(item.value) || !item.closeLabel || !props.onClose) return
  event.preventDefault()
  props.onClose(item.value)
}

watch([() => props.active, values, viewport], async ([active, ids, area], [previousActive, previousIds, previousArea]) => {
  const bar = header.value
  if (!bar || !area) return
  const focus = captureFocus(bar)
  const focusedId = focus?.element.closest<HTMLElement>('[data-document-tab]')?.dataset['documentTab']
  await nextTick()
  if (!bar.isConnected || active !== props.active) return
  if (active !== previousActive || area !== previousArea) {
    const selected = findTab(active)
    if (selected) revealTab(selected, area)
  }
  const focusStatus = focus?.status
  if (!focusStatus || focusStatus === 'moved') return
  if (active === previousActive && focusedId && ids.indexOf(focusedId) !== previousIds.indexOf(focusedId)) {
    const moved = findTab(focusedId)
    if (moved) revealTab(moved, area)
  }
  if (active === previousActive && focusStatus === 'retained') return
  const value = active === previousActive && focusedId && ids.includes(focusedId) ? focusedId : active
  const tab = findTab(value)?.querySelector<HTMLElement>('[role="tab"]')
  ;(tab ?? bar.querySelector<HTMLElement>('.opus-document-tabs__actions button:enabled'))?.focus()
})
</script>

<template>
  <div ref="header" class="opus-document-tabs__bar" :dir="direction" v-bind="size && controlRecipe({ size }).root">
    <div ref="navigation" class="opus-document-tabs__navigation">
      <button v-if="overflowing" type="button" class="opus-document-tabs__control opus-document-tabs__navigator"
        :aria-label="messages.previousTab" :aria-disabled="!canGoBack"
        @click="showNextTab(-1)"><PreviousIcon aria-hidden="true" /></button>
      <div ref="viewport" class="opus-document-tabs__viewport" @scroll.passive="measureNavigation">
        <!-- Tabs owns the roles; the reorder adds only movement and keeps focus on the tab handles. -->
        <UISequenceReorder semantics="none" :items="values" :direction="direction" :disabled="!canReorder" controlled handle-only
          :activation-distance="5" orientation="horizontal" class="opus-document-tabs__reorder" v-bind="reorderHandlers"
          v-slot="{ interaction, getPreviewState, refreshDropTarget }">
          <TabsList v-if="items.length" v-bind="label === undefined ? {} : { label }" as-child>
            <UIReorderGroup layout="horizontal" class="opus-document-tabs__list" preview-item-class="opus-document-tabs__item"
              :interaction="interaction" :get-preview-state="getPreviewState">
              <UISequenceReorderItem v-for="item in items" :key="item.value" :value="item.value"
                :disabled="disabledItems.has(item.value)" class="opus-document-tabs__item" :data-document-tab="item.value"
                :data-active="item.value === active || undefined">
                <component :is="canReorder ? UISequenceReorderHandle : DirectTrigger" as-child :label="item.label" :disabled="disabledItems.has(item.value)">
                  <TabsTrigger :value="item.value" class="opus-document-tabs__trigger"
                    :data-reorderable="canReorder && !disabledItems.has(item.value) || undefined"
                    :aria-keyshortcuts="item.closeLabel && onClose && !locked ? 'Delete' : undefined"
                    @keydown="closeWithKeyboard($event, item)">
                    <UIItemIcon v-if="item.icon" :icon="item.icon" />
                    <UIOverflowText class="opus-document-tabs__label" :text="item.label" trigger="parent"
                      :disabled="disabled || disabledItems.has(item.value) || interaction.sourceID !== null" />
                  </TabsTrigger>
                </component>
                <button v-if="item.closeLabel && onClose" type="button" class="opus-document-tabs__control opus-document-tabs__close"
                  :aria-label="item.closeLabel" :disabled="locked || disabledItems.has(item.value)" tabindex="-1" @click="onClose(item.value)">
                  <CloseIcon aria-hidden="true" />
                </button>
              </UISequenceReorderItem>
              <template #preview="{ id }">
                <TabPreview :item="tabsById.get(id)" :active="id === active" :closable="!!onClose" />
              </template>
            </UIReorderGroup>
          </TabsList>
          <UIReorderFeedback v-if="canReorder" :interaction="interaction" :pointer-origin="pointerOrigin"
            lift-class="opus-document-tabs__lift">
            <template #lift="{ id }"><TabPreview :item="tabsById.get(id)" :closable="!!onClose" /></template>
          </UIReorderFeedback>
          <ReorderEdgeScroll v-if="interaction.input === 'pointer'":viewport="viewport" :x="interaction.clientPoint?.x" :y="interaction.clientPoint?.y"
            :refresh-drop-target="refreshDropTarget" />
        </UISequenceReorder>
      </div>
      <button v-if="overflowing" type="button" class="opus-document-tabs__control opus-document-tabs__navigator"
        :aria-label="messages.nextTab" :aria-disabled="!canGoForward"
        @click="showNextTab(1)"><NextIcon aria-hidden="true" /></button>
    </div>
    <div v-if="$slots['actions']" class="opus-document-tabs__actions">
      <slot name="actions" :disabled="disabled" :readonly="readonly" />
    </div>
  </div>
</template>
