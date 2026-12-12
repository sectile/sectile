<script setup lang="ts">
import { ref } from 'vue'
import { createInternalLibraryTitles, internalLibraryColumns } from '~/data/internal-subjects'
import { createInternalEditableView } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-table-edit.vue'

// Whether a title can be reserved is the one value a librarian edits here, so each title carries it.
const titles = createInternalLibraryTitles().map(title => ({ ...title, reservable: title.status !== '정리 중' }))
const columns = [...internalLibraryColumns, { id: 'reservable', label: '예약 허용', kind: 'boolean' as const, capabilities: ['edit' as const] }]

// The service refuses to change the first title, which is on a restricted shelf.
const first = titles[0]!
const { resolve, harness, commit } = createInternalEditableView(titles, columns, {
  visible: ['title', 'reservable'],
  delayMs: 600,
  refuse: () => null,
})

async function save(rowID: string, columnID: string, value: unknown) {
  if (rowID === first.id) throw new Error('이 도서는 지금 바꿀 수 없습니다.')
  await commit(rowID, columnID, value)
}

const message = ref(`예약 허용을 바꿔 보세요. 첫 도서(${first.title})는 서버가 거절합니다.`)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:message="message" :source="resolve" :commit="save" />
    <template #footer>
      <output aria-live="polite">{{ message }}</output>
    </template>
  </InternalExample>
</template>
