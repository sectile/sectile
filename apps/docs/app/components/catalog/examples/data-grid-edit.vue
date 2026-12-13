<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPlaylistTracks, internalPlaylistColumns } from '~/data/internal-subjects'
import { createInternalEditableView } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-grid-edit.vue'

const { resolve, initialView, query, harness, commit } = createInternalEditableView(createInternalPlaylistTracks(), internalPlaylistColumns, { visible: ['title', 'artist'] })
const message = ref('곡명을 눌러 고쳐 보세요.')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:message="message" :resolve :initial-view :query :commit />
    <template #footer>
      <output aria-live="polite">{{ message }}</output>
    </template>
  </InternalExample>
</template>
