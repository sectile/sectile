<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPlaylistTracks, internalPlaylistColumns } from '~/data/internal-subjects'
import { createInternalFlatView } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-grid-disabled-cell.vue'

// A short playlist, so the tracks that are still being counted are on the screen.
const tracks = createInternalPlaylistTracks(12)
const titles = new Map(tracks.map(track => [track.id, track.title]))
const labels = new Map<string, string>(internalPlaylistColumns.map(column => [column.id, column.label]))
const { resolve, initialView, query } = createInternalFlatView(tracks, internalPlaylistColumns, { visible: ['title', 'artist', 'releasedOn', 'plays'] })

// Plays of a track released this year are still being counted.
const counting = new Set(tracks.filter(track => track.releasedOn >= '2026-01-01').map(track => track.id))

const cell = ref<{ rowID: string; columnID: string } | null>(null)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:cell="cell" :resolve :initial-view :query :counting />
    <template #footer>
      <output aria-live="polite">{{ cell ? `${titles.get(cell.rowID)}의 ${labels.get(cell.columnID)} 셀` : `방향키로 이동하면 집계 중인 재생 수 ${counting.size}칸을 건너뜁니다` }}</output>
    </template>
  </InternalExample>
</template>
