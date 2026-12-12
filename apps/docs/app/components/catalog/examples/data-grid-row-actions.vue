<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPlaylistTracks, internalPlaylistColumns } from '~/data/internal-subjects'
import { createInternalFlatView } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-grid-row-actions.vue'

const labels: Readonly<Record<string, string>> = { queue: '다음에 재생', save: '내 보관함에 담기', hide: '이 곡 숨기기' }
const tracks = createInternalPlaylistTracks()
const titles = new Map(tracks.map(track => [track.id, track.title]))
// The action column carries no data; the cell renders the menu.
const columns = [...internalPlaylistColumns, { id: 'actions', label: '작업', kind: 'text' as const }]
const { resolve, initialView, query } = createInternalFlatView(tracks, columns, {
  visible: ['title', 'artist', 'plays', 'actions'],
  overrides: { actions: { size: 80, capabilities: [] } },
})

const last = ref<{ rowID: string; actionID: string }>()
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example :resolve :initial-view :query @action="(rowID, actionID) => { last = { rowID, actionID } }" />
    <template #footer>
      <output aria-live="polite">{{ last ? `${titles.get(last.rowID)}: ${labels[last.actionID]}` : '작업 메뉴에서 항목을 고르세요.' }}</output>
    </template>
  </InternalExample>
</template>
