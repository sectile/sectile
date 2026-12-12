<script setup lang="ts">
import { createTabularSource } from '@sectile/opus'
import { ref } from 'vue'
import { createInternalLibraryTitles } from '~/data/internal-subjects'
import { createInternalPreviewHarness, internalLeafRows, internalPreviewAccess } from '~/utils/internal-preview-harness'
import Example, { number, type PageReport } from '../sources/data-table-pages.vue'

const rows = internalLeafRows(createInternalLibraryTitles())

// The harness answers like a server that counts the matching books and cuts the page asked for.
const harness = createInternalPreviewHarness((request: Parameters<typeof internalPreviewAccess>[1]) => internalPreviewAccess(rows, request), {
  settings: { delayMs: 600 },
})
const source = createTabularSource({
  columns: [{ id: 'callNumber' }, { id: 'title' }, { id: 'loanCount' }],
  source: { read: harness.read },
})

const report = ref<PageReport>()
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:report="report" :source />
    <template #footer v-if="report">
      <output>{{ number.format(report.page) }} / {{ report.pageCount === null ? '?' : number.format(report.pageCount) }} 페이지 (소장 도서 {{ report.total === null ? '건수 모름' : `${number.format(report.total)}권` }})</output>
    </template>
  </InternalExample>
</template>
