<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPlaylistTracks, internalPlaylistColumns } from '~/data/internal-subjects'
import { createInternalEditableView } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-grid-detail-edit.vue'

const { rows, resolve, initialView, query, harness, commit } = createInternalEditableView(createInternalPlaylistTracks(), internalPlaylistColumns, {
  visible: ['title', 'bpm'],
  overrides: { bpm: { capabilities: ['edit'], commit: 'optimistic' } },
  delayMs: 600,
})
const message = ref('템포를 고치면 아래 상세 영역도 같은 값을 보여 줍니다.')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:message="message" :resolve :initial-view :query :commit :default-details="[rows[0]!.id]" />
    <template #footer>
      <output aria-live="polite">{{ message }}</output>
    </template>
  </InternalExample>
</template>
