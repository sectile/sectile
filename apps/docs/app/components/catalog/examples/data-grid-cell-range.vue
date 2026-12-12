<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPlaylistTracks, internalPlaylistColumns } from '~/data/internal-subjects'
import { createInternalFlatView } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-grid-cell-range.vue'

const tracks = createInternalPlaylistTracks()
const titles = new Map(tracks.map(track => [track.id, track.title]))
const labels = new Map<string, string>(internalPlaylistColumns.map(column => [column.id, column.label]))
const { resolve, initialView, query } = createInternalFlatView(tracks, internalPlaylistColumns, { visible: ['title', 'artist', 'bpm', 'plays'] })

type CellAddress = { rowID: string; columnID: string }
const range = ref<{ anchor: CellAddress; focus: CellAddress } | null>(null)
const name = (cell: CellAddress) => `${titles.get(cell.rowID)}의 ${labels.get(cell.columnID)} 칸`
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:range="range" :resolve :initial-view :query />
    <template #footer>
      <output aria-live="polite">{{ range ? `선택한 범위: ${name(range.anchor)}에서 ${name(range.focus)}까지` : '셀을 누른 뒤 Shift와 방향키로 범위를 고르세요' }}</output>
    </template>
  </InternalExample>
</template>
