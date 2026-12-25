<script setup lang="ts">
import type { RemoteTableAnswer, RemoteTableRequest } from '@sectile/opus'
import { ref } from 'vue'
import { createInternalLibraryTitles, internalLibraryColumns } from '~/data/internal-subjects'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import { internalRemotePage } from '~/utils/internal-remote-page'
import Example from '../sources/data-table-remote.vue'

const titles = createInternalLibraryTitles()
const total = ref<number>()

const harness = createInternalPreviewHarness((request: RemoteTableRequest): RemoteTableAnswer => {
  const page = internalRemotePage(titles, internalLibraryColumns, request)
  total.value = page.total
  return {
    total: page.total,
    rows: page.items.map(({ id, title, author, category, publishedYear, loanCount }) => ({ id, cells: { title, author, category, publishedYear, loanCount } })),
  }
}, { settings: { delayMs: 400 }, empty: () => ({ rows: [], total: 0 }) })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example :source="harness" />
    <template #footer>
      <output aria-live="polite">{{ total === undefined ? '첫 페이지를 불러오는 중입니다' : `서버가 찾은 도서 ${total.toLocaleString('ko-KR')}권` }}</output>
    </template>
  </InternalExample>
</template>
