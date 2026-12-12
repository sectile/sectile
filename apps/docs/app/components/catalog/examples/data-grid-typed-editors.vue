<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPlaylistTracks, internalPlaylistColumns } from '~/data/internal-subjects'
import { internalPlaylistGenres } from '~/data/internal-subject-playlist'
import { createInternalEditableView } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-grid-typed-editors.vue'

const { resolve, initialView, query, harness, commit } = createInternalEditableView(createInternalPlaylistTracks(), internalPlaylistColumns, {
  visible: ['title', 'genre', 'releasedOn', 'featured'],
  delayMs: 600,
})
const message = ref('셀의 편집 버튼을 눌러 값을 바꿔 보세요.')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:message="message" :resolve :initial-view :query :commit :genres="internalPlaylistGenres" />
    <template #footer>
      <output aria-live="polite">{{ message }}</output>
    </template>
  </InternalExample>
</template>
