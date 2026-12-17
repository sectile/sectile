<script setup lang="ts">
import { useHostDirection } from '@sectile/vue/host-provider'
import { SequenceReorderHandle as UISequenceReorderHandle } from '@sectile/vue/reorder'
import { computed, defineComponent, h, onMounted, shallowRef, useSlots, useTemplateRef, type Component, type VNodeChild } from 'vue'
import { defineComponentHandlers } from '../../component-handlers'
import UIItemIcon from '../shared/UIItemIcon.vue'
import UIOverflowText from '../overflow-text/UIOverflowText.vue'
import ReorderEdgeScroll from '../reorder/ReorderEdgeScroll.vue'
import UIReorderFeedback from '../reorder/UIReorderFeedback.vue'
import UIReorderGroup from '../reorder/UIReorderGroup.vue'
import UISequenceReorder from '../reorder/UISequenceReorder.vue'
import { UISequenceReorderItem } from '../reorder/reorder-item'

type Tab = { value: string; label: string; icon?: Component }
const props = defineProps<{
  list: Component
  listProps: Record<string, unknown>
  items: readonly Tab[]
  /** The selected tab, which its moving copy marks while the tabs are reordered. */
  active: string
  orientation: 'horizontal' | 'vertical'
  disabledItems: readonly string[]
  /** A disabled or read-only tabs keeps its order. */
  locked: boolean
  onReorder?: ((values: readonly string[]) => void) | undefined
}>()
defineSlots<{
  /** The tab trigger of one item. */
  trigger(state: { item: Tab }): VNodeChild
  /** What the trigger shows, for the moving copy of a tab. Without it the copy shows the icon and label. */
  content?(state: { item: Tab }): VNodeChild
  /** Content beside the trigger, such as a close button. */
  end?(state: { item: Tab }): VNodeChild
}>()

// The handle is the tab itself, so a reorder never adds a second control to the keyboard order.
const DirectTrigger = defineComponent({
  inheritAttrs: false,
  setup(_, { slots }) { return () => slots['default']?.() },
})
const root = useTemplateRef<{ $el: HTMLElement }>('root')
const viewport = shallowRef<HTMLElement | null>(null)
onMounted(() => { viewport.value = root.value?.$el.closest<HTMLElement>('.opus-tabs__viewport') ?? null })

const direction = useHostDirection()
const values = computed(() => props.items.map(item => item.value))
const tabsById = computed(() => new Map(props.items.map(item => [item.value, item])))
const disabled = computed(() => new Set(props.disabledItems))
const canReorder = computed(() => !props.locked)
// The press point anchors the lifted tab; a drag starts only after the pointer travels along the strip.
const pointerOrigin = shallowRef<{ x: number; y: number }>()
// A pointer released well away from the strip cancels the move.
let dropAllowed = true

const handlers = defineComponentHandlers(UISequenceReorder, {
  'update:items'(order) {
    if (dropAllowed) props.onReorder?.(order)
  },
  interactionChange({ type, interaction: { input, clientPoint } }) {
    if (type === 'start') pointerOrigin.value = input === 'pointer' && clientPoint ? { ...clientPoint } : undefined
    if (input !== 'pointer' || !clientPoint) dropAllowed = true
    else {
      const bounds = viewport.value?.getBoundingClientRect()
      dropAllowed = !bounds || (clientPoint.x >= bounds.left - 16 && clientPoint.x <= bounds.right + 16
        && clientPoint.y >= bounds.top - 16 && clientPoint.y <= bounds.bottom + 16)
    }
  },
})

const slots = useSlots()

const TabPreview = defineComponent({
  props: { item: Object as () => Tab | undefined },
  setup(preview) {
    // The lifted copy is the whole item: a trigger-shaped label and the content beside it, none of it operable.
    return () => preview.item && [
      h('span', {
        'data-scope': 'tabs', 'data-part': 'trigger', class: 'opus-tabs__preview',
        'data-selected': preview.item.value === props.active ? '' : undefined,
      }, slots['content'] ? slots['content']({ item: preview.item }) : [
        preview.item.icon && h(UIItemIcon, { icon: preview.item.icon }),
        h(UIOverflowText, { text: preview.item.label, disabled: true }),
      ]),
      slots['end'] && h('span', { class: 'opus-tabs__item-end', inert: true, 'aria-hidden': 'true' }, slots['end']({ item: preview.item })),
    ]
  },
})
</script>

<template>
  <!-- Tabs owns the roles; the reorder adds only movement and keeps focus on the tab handles. -->
  <UISequenceReorder ref="root" semantics="none" :items="values" :direction="direction" :disabled="!canReorder" controlled handle-only
    :activation-distance="5" :orientation="orientation" class="opus-tabs__reorder" v-bind="handlers"
    v-slot="{ interaction, getPreviewState, refreshDropTarget }">
    <component :is="list" v-bind="listProps" as-child>
      <!-- The moving copy of the list takes only its classes, so the axis is a class as well as the list's orientation. -->
      <UIReorderGroup :layout="orientation === 'vertical' ? 'list' : 'horizontal'" preview-item-class="opus-tabs__item"
        :class="['opus-tabs__list', orientation === 'vertical' && 'opus-tabs__list--vertical']"
        :interaction="interaction" :get-preview-state="getPreviewState">
        <UISequenceReorderItem v-for="item in items" :key="item.value" :value="item.value"
          :disabled="disabled.has(item.value)" class="opus-tabs__item">
          <component :is="canReorder ? UISequenceReorderHandle : DirectTrigger" as-child :label="item.label" :disabled="disabled.has(item.value)">
            <slot name="trigger" :item="item" />
          </component>
          <span v-if="$slots['end']" class="opus-tabs__item-end"><slot name="end" :item="item" /></span>
        </UISequenceReorderItem>
        <template #preview="{ id }"><TabPreview :item="tabsById.get(id)" /></template>
      </UIReorderGroup>
    </component>
    <UIReorderFeedback v-if="canReorder" :interaction="interaction" :pointer-origin="pointerOrigin" lift-class="opus-tabs__lift">
      <template #lift="{ id }"><TabPreview :item="tabsById.get(id)" /></template>
    </UIReorderFeedback>
    <ReorderEdgeScroll v-if="interaction.input === 'pointer'" :viewport="viewport" :x="interaction.clientPoint?.x" :y="interaction.clientPoint?.y"
      :refresh-drop-target="refreshDropTarget" />
  </UISequenceReorder>
</template>
