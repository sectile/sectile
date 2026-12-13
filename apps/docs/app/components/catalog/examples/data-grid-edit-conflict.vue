<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPlaylistTracks, internalPlaylistColumns } from '~/data/internal-subjects'
import { createInternalEditableView } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-grid-edit-conflict.vue'

const { rows, resolve, initialView, query, harness, commit, publish } = createInternalEditableView(createInternalPlaylistTracks(), internalPlaylistColumns, { visible: ['title', 'artist'] })
const message = ref('곡명 편집 버튼을 누른 뒤 서버 값을 바꿔 보세요.')

// Another listener's edit reaches the service: the first track gets a new title there, then the grid reads again.
const reloadRequest = ref(0)
// Each press gives the title another edition, so every press is a change the open editor can conflict with.
const editions = ['리마스터', '라이브', '어쿠스틱']
function changeOnServer() {
  const first = rows[0] as { title: string }
  first.title = `${first.title.replace(/ \([^)]+\)$/, '')} (${editions[reloadRequest.value % editions.length]})`
  publish()
  reloadRequest.value += 1
}
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" @click="changeOnServer">서버에서 첫 곡 이름 바꾸기</UIButton>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:message="message" :resolve :initial-view :query :commit :reload-request />
    <template #footer>
      <output aria-live="polite">{{ message }}</output>
    </template>
  </InternalExample>
</template>
