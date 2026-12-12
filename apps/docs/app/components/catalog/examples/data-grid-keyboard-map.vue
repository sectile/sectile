<script setup lang="ts">
import { computed, ref } from 'vue'
import type { TabularRowSelection } from '@sectile/opus'
import { createInternalPlaylistTracks, internalPlaylistColumns } from '~/data/internal-subjects'
import { createInternalFlatView } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-grid-keyboard-map.vue'

const tracks = createInternalPlaylistTracks()
const titles = new Map(tracks.map(track => [track.id, track.title]))
const labels = new Map<string, string>(internalPlaylistColumns.map(column => [column.id, column.label]))
const { resolve, initialView, query } = createInternalFlatView(tracks, internalPlaylistColumns, { visible: ['title', 'artist', 'genre'] })

const cell = ref<{ rowID: string; columnID: string } | null>(null)
const selection = ref<TabularRowSelection>()
const selected = computed(() => {
  const value = selection.value
  if (value === undefined) return 0
  return value.kind === 'explicit-rows' ? value.rowIDs.length : tracks.length - value.excludedRowIDs.length
})
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:cell="cell" v-model:selection="selection" :resolve :initial-view :query />
    <template #footer>
      <output aria-live="polite">{{ cell ? `${titles.get(cell.rowID)}의 ${labels.get(cell.columnID)} 셀` : '현재 셀 없음' }}, {{ selected }}곡 선택</output>
    </template>
  </InternalExample>
</template>
