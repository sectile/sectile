<script lang="ts">
export interface Track {
  readonly id: string
  readonly title: string
  readonly artist: string
  readonly genre: string
  readonly plays: number
}
</script>

<script setup lang="ts">
import {
  createRemoteTableData, TabularExportMenu, TabularFilterPopover,
  type DataSource, type RemoteTableAnswer, type RemoteTableRequest, type TabularTransferOutcome,
} from '@sectile/opus'

const { source, readTracks, genres } = defineProps<{
  source: DataSource<RemoteTableRequest, RemoteTableAnswer>
  /** Reads tracks by their ids, for an export of selected rows that are on other pages. */
  readTracks: (ids: readonly string[], options: { readonly signal: AbortSignal }) => Promise<readonly Track[]>
  genres: readonly string[]
}>()

const selected = defineModel<readonly string[]>('selected', { default: () => [] })
const outcome = defineModel<TabularTransferOutcome>('outcome')

const tracks = createRemoteTableData({
  columns: [
    { id: 'title', label: '곡명' },
    { id: 'artist', label: '아티스트', sortable: false },
    { id: 'genre', label: '장르', sortable: false, filterOptions: genres.map(genre => ({ value: genre, label: genre })) },
    { id: 'plays', label: '재생 수', type: 'number' },
  ],
  source,
  readRows: async (ids, options) => (await readTracks(ids, options)).map(({ id, ...cells }) => ({ id, cells })),
  // The most rows this API answers at once. An export of every match asks for page after page of them.
  exportPageSize: 100,
})
</script>

<template>
  <UIDataGrid
    v-model:selected="selected"
    :data="tracks" label="곡 목록" :page-size="8" lines="grid" selection-mode="multiple"
    :filter-popover="TabularFilterPopover" :export-menu="TabularExportMenu" export-file-name="플레이리스트"
    transfer-status="hidden" @transfer="outcome = $event"
  />
</template>
