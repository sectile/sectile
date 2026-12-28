<script setup lang="ts">
import { DragHandleIcon } from '../shared/icons'
import { useMessages } from '../shared/opus.messages'
import { OrderedTransitionGroup } from '../shared/ordered-transition-group'
import { tagsInputMessages } from './tags-input.messages'
import UITagChip from './UITagChip.vue'

defineProps<{
  tags: readonly { readonly id: string; readonly text: string; readonly index: number }[]
  readonly: boolean
  /** Keeps the place of the handles that move the tags, which work once reordering has loaded. */
  handles?: boolean
}>()
defineSlots<{ icon?(state: { tag: string }): unknown }>()
const messages = useMessages('tagsInput', tagsInputMessages)
</script>

<template>
  <OrderedTransitionGroup tag="div" name="opus-tag" pin class="opus-tags-input__chips"
    @before-leave="(element: Element) => element.setAttribute('inert', '')">
    <UITagChip
      v-for="tag in tags"
      :key="tag.id"
      :index="tag.index"
      :readonly="readonly"
      class="opus-tags-input__chip"
    >
      <template v-if="handles" #leading>
        <button type="button" disabled :aria-label="messages.move(tag.text)" class="opus-tags-input__handle">
          <DragHandleIcon aria-hidden="true" />
        </button>
      </template>
      <template v-if="$slots['icon']" #icon><slot name="icon" :tag="tag.text" /></template>
    </UITagChip>
  </OrderedTransitionGroup>
</template>
