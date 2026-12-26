<script setup lang="ts">
import { DragHandleIcon, RemoveIcon } from '../shared/icons'
import { computed, nextTick } from 'vue'
import { defineComponentHandlers } from '../../component-handlers'
import { SequenceReorderHandle as UISequenceReorderHandle } from '@sectile/vue/reorder'
import UIReorderFeedback from '../reorder/UIReorderFeedback.vue'
import UIReorderGroup from '../reorder/UIReorderGroup.vue'
import UISequenceReorder from '../reorder/UISequenceReorder.vue'
import { UISequenceReorderItem } from '../reorder/reorder-item'
import { useMessages } from '../shared/opus.messages'
import { OrderedTransitionGroup } from '../shared/ordered-transition-group'
import { tagsInputMessages } from './tags-input.messages'
import UITagChip from './UITagChip.vue'

const props = defineProps<{
  value: readonly string[]
  readonly: boolean
  reorderable: boolean
  overflow: 'wrap' | 'scroll'
}>()
/** What the field states for its chips. */
const chipProperties = ['--opus-tag-font', '--opus-tag-height', '--opus-tag-line-height', '--opus-tag-radius']
const messages = useMessages('tagsInput', tagsInputMessages)
const emit = defineEmits<{ reorder: [value: readonly string[]] }>()
defineSlots<{ icon?(state: { tag: string }): unknown }>()

const tags = computed(() => {
  const occurrences = new Map<string, number>()
  return props.value.map((text, index) => {
    const occurrence = occurrences.get(text) ?? 0
    occurrences.set(text, occurrence + 1)
    return { id: JSON.stringify([text, occurrence]), text, index }
  })
})
const ids = computed(() => tags.value.map(({ id }) => id))
const textById = computed(() => new Map(tags.value.map(({ id, text }) => [id, text])))

const reorderHandlers = defineComponentHandlers(UISequenceReorder, {
  async 'update:items'(order) {
    const next = order.map(id => textById.value.get(id))
    if (!next.every(tag => tag !== undefined)) return

    const activeElement = document.activeElement
    const handle = activeElement?.matches('.opus-tags-input__chip')
      ? activeElement.querySelector('.opus-tags-input__handle')
      : activeElement
    const sorter = handle?.closest('.opus-tags-input__sorter')
    emit('reorder', next)
    if (!(handle instanceof HTMLElement) || !sorter || !handle.matches('.opus-tags-input__handle')) return

    // A browser takes the focus from an element that is put in another place.
    await nextTick()
    const active = handle.ownerDocument.activeElement
    if (handle.isConnected && (active === handle.ownerDocument.body || sorter.contains(active))) {
      handle.focus({ preventScroll: true })
    }
  },
})
</script>

<template>
  <UISequenceReorder
    v-if="reorderable && tags.length"
    v-slot="{ interaction, getPreviewState }"
    :items="ids"
    controlled
    handle-only
    keyboard-mode="preview"
    orientation="horizontal"
    :label="messages.order"
    class="opus-tags-input__sorter"
    v-bind="reorderHandlers"
  >
    <UIReorderGroup
      :layout="overflow === 'scroll' ? 'horizontal' : 'wrap'"
      :interaction="interaction"
      :get-preview-state="getPreviewState"
      preview-item-class="opus-tags-input__chip"
      class="opus-tags-input__chips"
    >
      <UISequenceReorderItem v-for="tag in tags" :key="tag.id" :value="tag.id" class="opus-tags-input__chip">
        <UITagChip :index="tag.index" :readonly="readonly" class="opus-tags-input__chip-content">
          <template #leading>
            <UISequenceReorderHandle :label="messages.move(tag.text)" class="opus-tags-input__handle">
              <DragHandleIcon aria-hidden="true" />
            </UISequenceReorderHandle>
          </template>
          <template v-if="$slots['icon']" #icon><slot name="icon" :tag="tag.text" /></template>
        </UITagChip>
      </UISequenceReorderItem>
      <template #preview-handle><DragHandleIcon class="opus-tags-input__icon" /></template>
      <template #preview="{ id }">
        <span v-if="$slots['icon'] && textById.has(id)" class="opus-tags-input__tag-icon" aria-hidden="true">
          <slot name="icon" :tag="textById.get(id) ?? ''" />
        </span>
        <span class="opus-tags-input__text">{{ textById.get(id) }}</span>
        <span class="opus-tags-input__delete-visual"><RemoveIcon class="opus-tags-input__icon" /></span>
      </template>
    </UIReorderGroup>
    <UIReorderFeedback :interaction="interaction" lift-class="opus-tags-input__chip" :lift-properties="chipProperties">
      <template #lift-handle><DragHandleIcon class="opus-tags-input__icon" /></template>
      <template #lift="{ id }">
        <span v-if="$slots['icon'] && textById.has(id)" class="opus-tags-input__tag-icon" aria-hidden="true">
          <slot name="icon" :tag="textById.get(id) ?? ''" />
        </span>
        <span class="opus-tags-input__text">{{ textById.get(id) }}</span>
        <span class="opus-tags-input__delete-visual"><RemoveIcon class="opus-tags-input__icon" /></span>
      </template>
    </UIReorderFeedback>
  </UISequenceReorder>
  <OrderedTransitionGroup v-else tag="div" name="opus-tag" pin class="opus-tags-input__chips"
    @before-leave="(element: Element) => element.setAttribute('inert', '')">
    <UITagChip
      v-for="tag in tags"
      :key="tag.id"
      :index="tag.index"
      :readonly="readonly"
      class="opus-tags-input__chip"
    >
      <template v-if="$slots['icon']" #icon><slot name="icon" :tag="tag.text" /></template>
    </UITagChip>
  </OrderedTransitionGroup>
</template>
