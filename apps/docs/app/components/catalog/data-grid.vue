<script setup lang="ts">
import { createInternalPlaylistTracks, internalPlaylistColumns } from '~/data/internal-subjects'
import { createInternalFlatView } from '~/utils/internal-subject-resolver'
import Example from './sources/data-grid.vue'

const tracks = createInternalPlaylistTracks()
const { resolve, initialView, query } = createInternalFlatView(tracks, internalPlaylistColumns, {
  visible: ['title', 'artist', 'genre', 'bpm', 'durationSeconds', 'plays'],
})
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example :resolve :initial-view :query />
    <template #footer>
      <output>수록곡 {{ tracks.length }}곡 중 50곡을 한 번에 불러옵니다</output>
    </template>
  </InternalExample>
</template>
