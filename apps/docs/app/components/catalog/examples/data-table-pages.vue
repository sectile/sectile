<script setup lang="ts">
import { createTabularSource } from '@sectile/opus'
import { ref } from 'vue'
import { createInternalLibraryTitles } from '~/data/internal-subjects'
import { createInternalPreviewHarness, internalLeafRows, internalPreviewAccess } from '~/utils/internal-preview-harness'
import { internalTabularStatusLabels, type InternalTabularStatus } from '~/utils/internal-tabular-status'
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
const status = ref<InternalTabularStatus>('not-loaded')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:report="report" v-model:status="status" :source />
    <template #footer>
      <output aria-live="polite">
        <template v-if="report && (status === 'ready' || status === 'refetching' || status === 'stale' || status === 'error-refetch')">
          {{ number.format(report.page) }} / {{ report.pageCount === null ? '?' : number.format(report.pageCount) }} 페이지 (소장 도서 {{ report.total === null ? '건수 모름' : `${number.format(report.total)}권` }}),
        </template>
        {{ internalTabularStatusLabels[status] }}
      </output>
    </template>
  </InternalExample>
</template>
