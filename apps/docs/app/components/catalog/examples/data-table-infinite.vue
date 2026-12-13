<script setup lang="ts">
import { ref } from 'vue'
import { createInternalLibraryTitles } from '~/data/internal-subjects'
import { createInternalPreviewHarness, internalLeafRows, type InternalPreviewTabularRequest } from '~/utils/internal-preview-harness'
import { internalTabularStatusLabels } from '~/utils/internal-tabular-status'
import Example, { batch, retained, type InfiniteReport, type TableStatus } from '../sources/data-table-infinite.vue'

// One hundred titles, answered a window at a time. The answer never says how many there are.
const rows = internalLeafRows(createInternalLibraryTitles().slice(0, 100))

const harness = createInternalPreviewHarness((request: InternalPreviewTabularRequest) => {
  const { start, count } = request.access.kind === 'window' ? request.access : { start: 0, count: batch }
  return {
    ...request, rows: rows.slice(start, start + count), viewRevision: request.requestID,
    matchingLeafCount: { kind: 'unknown' as const },
    visibleRowCount: { kind: 'unknown' as const },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'callNumber' }, { id: 'title' }], headers: [] },
    removedRowIDs: [],
  }
}, {
  settings: { delayMs: 600 },
  empty: (_request, result) => ({ ...result, rows: [] }),
})

const status = ref<TableStatus>('not-loaded')
const report = ref<InfiniteReport>({ end: 0, total: null, rows: 0 })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:status="status" v-model:report="report" :source="harness.read" />
    <template #footer>
      <output aria-live="polite">
        {{ report.end }}번째 도서까지 요청했고,
        {{ report.total === null ? '전체 권수는 아직 모르며,' : `전체 ${report.total}권을 확인했고,` }}
        메모리에 {{ report.rows }}행 (최대 {{ retained }}행). {{ internalTabularStatusLabels[status] }}
      </output>
    </template>
  </InternalExample>
</template>
