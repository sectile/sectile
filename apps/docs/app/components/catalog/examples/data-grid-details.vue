<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPlaylistTracks, internalPlaylistColumns } from '~/data/internal-subjects'
import { createInternalFlatView } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-grid-details.host.vue'

const tracks = createInternalPlaylistTracks()
const titles = new Map(tracks.map(track => [track.id, track.title]))
const { resolve, initialView, query } = createInternalFlatView(tracks, internalPlaylistColumns, { visible: ['title', 'artist'] })

const queued = ref<readonly string[]>([])
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example :resolve :initial-view :query @queue="(id: string) => { if (!queued.includes(id)) queued = [...queued, id] }" />
    <template #footer>
      <output aria-live="polite">{{ queued.length ? `다음에 재생할 곡: ${queued.map(id => titles.get(id)).join(', ')}` : '아직 대기열에 담은 곡이 없습니다.' }}</output>
    </template>
  </InternalExample>
</template>
