<script setup lang="ts">
import { createTableData, TabularCopyButton, TabularExportMenu, TabularFilterPopover, type TabularTransferOutcome } from '@sectile/opus'
import { computed } from 'vue'

interface Track {
  id: string
  title: string
  artist: string
  genre: string
  bpm: number
  releasedOn: string
  plays: number
}

const { tracks, genres } = defineProps<{
  tracks: readonly Track[]
  genres: readonly string[]
}>()

// How the last export or copy ended, for the application to show.
const outcome = defineModel<TabularTransferOutcome>('outcome')

// Columns declare what they hold: a number or a date sorts and filters by range, and a column with
// `filterOptions` filters by choice. Columns that are not worth reordering by opt out of sorting.
const data = computed(() => createTableData({
  columns: [
    { id: 'title', label: '곡명' },
    { id: 'artist', label: '아티스트', sortable: false },
    { id: 'genre', label: '장르', sortable: false, filterOptions: genres.map(genre => ({ value: genre, label: genre })) },
    { id: 'bpm', label: '템포', type: 'number' },
    { id: 'releasedOn', label: '발매일', type: 'date' },
    { id: 'plays', label: '재생 수', type: 'number' },
  ],
  rows: tracks.map(({ id, ...cells }) => ({ id, cells })),
}))
</script>

<template>
  <UIDataGrid
    :data label="곡 목록" :page-size="8" lines="grid" export-file-name="플레이리스트"
    :filter-popover="TabularFilterPopover" :copy-button="TabularCopyButton" :export-menu="TabularExportMenu"
    transfer-status="hidden" @transfer="outcome = $event"
  />
</template>
