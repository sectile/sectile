<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPlaylistTracks, internalPlaylistColumns } from '~/data/internal-subjects'
import { createInternalFlatView } from '~/utils/internal-subject-resolver'
import { columns } from '../sources/data-grid-columns.vue'
import Example from '../sources/data-grid-columns.host.vue'

// Five columns start visible; the visibility list offers all seven. The genre column starts pinned to the end.
const { resolve, initialView, query } = createInternalFlatView(createInternalPlaylistTracks(), internalPlaylistColumns, {
  visible: ['title', 'artist', 'genre', 'bpm', 'plays'],
  overrides: {
    title: { grow: 1, minSize: 160 },
    artist: { size: 140, minSize: 80, maxSize: 240 },
    genre: { size: 110, initialPin: 'end' },
    bpm: { size: 96 },
    durationSeconds: { size: 96, initialVisible: false },
    releasedOn: { size: 120, initialVisible: false },
    plays: { size: 120 },
  },
})

const labels = new Map<string, string>(columns.map(({ id, label }) => [id, label]))
const order = ref<readonly string[]>([])
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:order="order" :resolve :initial-view :query />
    <template #footer>
      <output aria-live="polite">열 순서: {{ order.map(id => labels.get(id)).join(', ') }}</output>
    </template>
  </InternalExample>
</template>
