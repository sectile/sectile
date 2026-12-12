<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPlaylistTracks, internalPlaylistColumns } from '~/data/internal-subjects'
import { createInternalFlatView } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-grid-cell-range.vue'

const { resolve, initialView, query } = createInternalFlatView(createInternalPlaylistTracks(), internalPlaylistColumns, { visible: ['title', 'artist', 'bpm', 'plays'] })
const range = ref('')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:range="range" :resolve :initial-view :query />
    <template #footer>
      <output aria-live="polite">{{ range ? `선택한 범위 ${range}` : '셀을 누른 채 끌거나 Shift와 방향키로 범위를 고르세요' }}</output>
    </template>
  </InternalExample>
</template>
