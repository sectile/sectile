<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPlaylistTracks, internalPlaylistColumns } from '~/data/internal-subjects'
import { internalPlaylistGenres } from '~/data/internal-subject-playlist'
import { createInternalPreviewHarness, type InternalPreviewTabularRequest } from '~/utils/internal-preview-harness'
import { createInternalFlatView, internalEmptyView } from '~/utils/internal-subject-resolver'
import { internalTabularStatusLabels, type InternalTabularStatus } from '~/utils/internal-tabular-status'
import Example from '../sources/data-grid-filter.vue'

const tracks = createInternalPlaylistTracks()
const { resolve, initialView, query } = createInternalFlatView(tracks, internalPlaylistColumns, { visible: ['title', 'artist', 'genre'] })

// The harness is the playlist service: it answers a filter after its response time, fails or finds none.
const harness = createInternalPreviewHarness((request: InternalPreviewTabularRequest) => resolve(request), { settings: { delayMs: 400 }, empty: internalEmptyView })

const matching = ref<number>()
const status = ref<InternalTabularStatus>('not-loaded')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:matching="matching" v-model:status="status" :resolve="harness.read" :initial-view :query :genres="internalPlaylistGenres" />
    <template #footer>
      <output aria-live="polite">{{ status === 'ready' && matching !== undefined ? `${tracks.length}곡 중 ${matching}곡이 조건에 맞습니다` : internalTabularStatusLabels[status] }}</output>
    </template>
  </InternalExample>
</template>
