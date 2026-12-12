<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPlaylistTracks, internalPlaylistColumns } from '~/data/internal-subjects'
import { createInternalEditableView } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-grid-optimistic-edit.vue'

// The service refuses a tempo above 220, as a rule of its own.
const { resolve, initialView, query, harness, commit } = createInternalEditableView(createInternalPlaylistTracks(), internalPlaylistColumns, {
  visible: ['title', 'bpm'],
  overrides: { bpm: { capabilities: ['edit'], commit: 'optimistic' } },
  delayMs: 2000,
  refuse: (columnID, value) => columnID === 'bpm' && Number(value) > 220 ? '템포는 220을 넘을 수 없습니다.' : null,
})
const message = ref('템포를 고쳐 보세요. 220을 넘는 값은 서버가 거절합니다.')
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
