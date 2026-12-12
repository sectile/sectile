<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPlaylistTracks, internalPlaylistColumns } from '~/data/internal-subjects'
import { internalPlaylistGenres } from '~/data/internal-subject-playlist'
import { createInternalFlatView } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-grid-filter.vue'

const tracks = createInternalPlaylistTracks()
const { resolve, initialView, query } = createInternalFlatView(tracks, internalPlaylistColumns, { visible: ['title', 'artist', 'genre'] })

const matching = ref<number>()
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:matching="matching" :resolve :initial-view :query :genres="internalPlaylistGenres" />
    <template #footer>
      <output aria-live="polite">{{ matching === undefined ? '' : `${tracks.length}곡 중 ${matching}곡이 조건에 맞습니다` }}</output>
    </template>
  </InternalExample>
</template>
