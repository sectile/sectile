<script setup lang="ts">
import { computed, ref } from 'vue'
import type { TabularRowSelection } from '@sectile/opus'
import { createInternalPlaylistTracks, internalPlaylistColumns } from '~/data/internal-subjects'
import { createInternalFlatView } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-grid-row-selection.vue'

const tracks = createInternalPlaylistTracks()
// A leading column holds the selection controls; it carries no data.
const columns = [{ id: 'selected', label: '선택', kind: 'boolean' as const }, ...internalPlaylistColumns]
const { resolve, initialView, query } = createInternalFlatView(tracks, columns, {
  visible: ['selected', 'title', 'artist'],
  overrides: { selected: { size: 64, capabilities: [] }, title: { capabilities: ['sort'] } },
})

const selection = ref<TabularRowSelection>()
const selected = computed(() => {
  const value = selection.value
  if (value === undefined) return 0
  return value.kind === 'explicit-rows' ? value.rowIDs.length : tracks.length - value.excludedRowIDs.length
})
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:selection="selection" :resolve :initial-view :query />
    <template #footer>
      <output aria-live="polite">{{ selected ? `${tracks.length}곡 중 ${selected}곡을 선택했습니다` : '곡 앞의 체크박스를 눌러 선택해 보세요' }}</output>
    </template>
  </InternalExample>
</template>
