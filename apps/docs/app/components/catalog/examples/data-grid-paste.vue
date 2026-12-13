<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPlaylistTracks, internalPlaylistColumns } from '~/data/internal-subjects'
import { createInternalEditableView } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-grid-paste.vue'

const { resolve, initialView, query, harness, commitAll: commit } = createInternalEditableView(createInternalPlaylistTracks(), internalPlaylistColumns, {
  visible: ['title', 'bpm', 'durationSeconds', 'plays'],
  delayMs: 600,
  refuse: (columnID, value) => columnID === 'bpm' && !(Number(value) >= 40 && Number(value) <= 220) ? '템포는 40에서 220 사이여야 합니다.' : null,
})
const message = ref('')

// A sheet the person could have copied: the tempo, length and plays of three tracks.
const sample = '92\t214\t18200\n108\t187\t9400\n76\t241\t3100'
const copied = ref(false)
async function copySample() {
  try {
    await navigator.clipboard.writeText(sample)
    copied.value = true
  } catch {
    copied.value = false
  }
}
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" @click="copySample">예시 값 3줄 복사</UIButton>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:message="message" :resolve :initial-view :query :commit />
    <template #footer>
      <output aria-live="polite">{{ message || (copied ? '템포 칸을 고르고 Ctrl+V를 누르세요' : '예시 값을 복사한 뒤 템포 칸을 고르고 Ctrl+V로 붙이세요') }}</output>
    </template>
  </InternalExample>
</template>
