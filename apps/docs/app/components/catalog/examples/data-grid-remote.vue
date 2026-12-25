<script setup lang="ts">
import type { RemoteTableAnswer, RemoteTableRequest, TabularTransferOutcome } from '@sectile/opus'
import { computed, ref } from 'vue'
import { createInternalPlaylistTracks } from '~/data/internal-subjects'
import { internalPlaylistColumns, internalPlaylistGenres } from '~/data/internal-subject-playlist'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import { internalRemotePage } from '~/utils/internal-remote-page'
import Example from '../sources/data-grid-remote.vue'

const tracks = createInternalPlaylistTracks()
const scopes = { 'view': '지금 보이는 행', 'selection': '선택한 행', 'all-matching': '조건에 맞는 모든 행' } as const

const harness = createInternalPreviewHarness((request: RemoteTableRequest): RemoteTableAnswer => {
  const { items, total } = internalRemotePage(tracks, internalPlaylistColumns, request)
  return { total, rows: items.map(({ id, title, artist, genre, plays }) => ({ id, cells: { title, artist, genre, plays } })) }
}, { settings: { delayMs: 400 }, empty: () => ({ rows: [], total: 0 }) })

const byID = createInternalPreviewHarness((ids: readonly string[]) =>
  tracks.filter(track => ids.includes(track.id)).map(({ id, title, artist, genre, plays }) => ({ id, title, artist, genre, plays })))

const selected = ref<readonly string[]>([])
const outcome = ref<TabularTransferOutcome>()

const result = computed(() => {
  const value = outcome.value
  if (value?.kind !== 'export') return '행을 고르거나 내보내기 메뉴를 눌러 보세요'
  return value.ok ? `${scopes[value.scope]} ${value.rowCount}행을 ${value.fileName}로 내보냈습니다` : '내보내지 못했습니다'
})
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:selected="selected" v-model:outcome="outcome" :source="harness" :read-tracks="byID.read" :genres="internalPlaylistGenres" />
    <template #footer>
      <output aria-live="polite">선택한 곡 {{ selected.length }}개. {{ result }}</output>
    </template>
  </InternalExample>
</template>
