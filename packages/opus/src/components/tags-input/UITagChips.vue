<script lang="ts">
import { computed, h } from 'vue'
import { laterPart } from '../shared/later-part'
import type UIReorderableTagChips from './UIReorderableTagChips.vue'
import UITagChipRow from './UITagChipRow.vue'

type ReorderableProps = InstanceType<typeof UIReorderableTagChips>['$props']

const ReorderableTagChips = laterPart(() => import('./UIReorderableTagChips.vue'),
  ({ tags, readonly }: ReorderableProps, { slots }) => h('div', { class: 'opus-tags-input__sorter' }, [h(UITagChipRow, { tags, readonly, handles: true }, slots)]))
</script>

<script setup lang="ts">
const props = defineProps<{
  value: readonly string[]
  readonly: boolean
  reorderable: boolean
  overflow: 'wrap' | 'scroll'
}>()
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
</script>

<template>
  <ReorderableTagChips v-if="reorderable && tags.length" :tags="tags" :readonly="readonly" :overflow="overflow" @reorder="emit('reorder', $event)">
    <template v-if="$slots['icon']" #icon="{ tag }"><slot name="icon" :tag="tag" /></template>
  </ReorderableTagChips>
  <UITagChipRow v-else :tags="tags" :readonly="readonly">
    <template v-if="$slots['icon']" #icon="{ tag }"><slot name="icon" :tag="tag" /></template>
  </UITagChipRow>
</template>
