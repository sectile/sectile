<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPlaylistTracks, internalPlaylistColumns } from '~/data/internal-subjects'
import { createInternalFlatView } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-grid-cursor.vue'

const tracks = createInternalPlaylistTracks()
const titles = new Map(tracks.map(track => [track.id, track.title]))
const labels = new Map<string, string>(internalPlaylistColumns.map(column => [column.id, column.label]))
const { resolve, initialView, query } = createInternalFlatView(tracks, internalPlaylistColumns, { visible: ['title', 'artist', 'genre'] })

const cell = ref<{ rowID: string; columnID: string } | null>(null)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:cell="cell" :resolve :initial-view :query />
    <template #footer>
      <output aria-live="polite">{{ cell ? `${titles.get(cell.rowID)}의 ${labels.get(cell.columnID)} 셀` : '셀을 누르거나 방향키로 이동해 보세요' }}</output>
    </template>
  </InternalExample>
</template>
