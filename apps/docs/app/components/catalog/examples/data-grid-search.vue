<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPlaylistTracks, internalPlaylistColumns } from '~/data/internal-subjects'
import { createInternalPreviewHarness, type InternalPreviewTabularRequest } from '~/utils/internal-preview-harness'
import { createInternalFlatView, internalEmptyView } from '~/utils/internal-subject-resolver'
import { internalTabularStatusLabels, type InternalTabularStatus } from '~/utils/internal-tabular-status'
import Example from '../sources/data-grid-search.vue'

const tracks = createInternalPlaylistTracks()
const { resolve, initialView, query } = createInternalFlatView(tracks, internalPlaylistColumns, { visible: ['title', 'artist', 'genre'] })

// The harness is the playlist service: it answers a search after its response time, fails or finds none.
const harness = createInternalPreviewHarness((request: InternalPreviewTabularRequest) => resolve(request), { settings: { delayMs: 600 }, empty: internalEmptyView })

const search = ref('')
const enabled = ref(true)
const matching = ref<number>()
const status = ref<InternalTabularStatus>('not-loaded')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISearchField v-model="search" label="곡 검색" size="sm" placeholder="곡명이나 아티스트" />
      <UISwitch v-model="enabled" label="검색 적용" size="sm" variant="outline" />
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:matching="matching" v-model:status="status" :resolve="harness.read" :initial-view :query :search :enabled />
    <template #footer>
      <output aria-live="polite">{{ status === 'ready' && matching !== undefined ? (search.trim() && enabled ? `${tracks.length}곡 중 ${matching}곡이 검색어와 맞습니다` : `${tracks.length}곡 모두 표시합니다`) : internalTabularStatusLabels[status] }}</output>
    </template>
  </InternalExample>
</template>
