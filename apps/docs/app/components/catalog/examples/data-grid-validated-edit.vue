<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPlaylistTracks, internalPlaylistColumns } from '~/data/internal-subjects'
import { createInternalEditableView } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-grid-validated-edit.vue'

const { resolve, initialView, query, harness, commit } = createInternalEditableView(createInternalPlaylistTracks(), internalPlaylistColumns, { visible: ['title', 'bpm'] })
const message = ref('템포 옆 편집 버튼을 누르세요.')
const blur = ref<'commit' | 'cancel' | 'keep'>('keep')
const blurOptions = [
  { value: 'keep', label: '편집을 열어 둠' },
  { value: 'commit', label: '값을 확정' },
  { value: 'cancel', label: '편집을 취소' },
]
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalExampleControl v-slot="{ labelID }" label="포커스를 잃으면">
        <UISelect v-model="blur" :options="blurOptions" size="sm" :aria-labelledby="labelID" />
      </InternalExampleControl>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:message="message" :resolve :initial-view :query :commit :blur />
    <template #footer>
      <output aria-live="polite">{{ message }}</output>
    </template>
  </InternalExample>
</template>
