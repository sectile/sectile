<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPlaylistTracks, internalPlaylistColumns } from '~/data/internal-subjects'
import { createInternalFlatView } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-grid-sort.vue'

// A playlist is grouped by genre and then ordered by tempo, so only those two columns sort.
const { resolve, initialView, query } = createInternalFlatView(createInternalPlaylistTracks(), internalPlaylistColumns, {
  visible: ['title', 'genre', 'bpm'],
  overrides: { title: { capabilities: [] } },
})

const labels = new Map<string, string>(internalPlaylistColumns.map(column => [column.id, column.label]))
const sort = ref<readonly { columnID: string; direction: 'ascending' | 'descending' }[]>([])
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:sort="sort" :resolve :initial-view :query />
    <template #footer>
      <output aria-live="polite">{{ sort.length ? `정렬: ${sort.map(rule => `${labels.get(rule.columnID)} ${rule.direction === 'ascending' ? '오름차순' : '내림차순'}`).join(', ')}` : '정렬 없음, 원래 순서' }}</output>
    </template>
  </InternalExample>
</template>
