<script setup lang="ts">
import { ref } from 'vue'
import { createInternalLibraryTitles } from '~/data/internal-subjects'
import { createInternalPreviewHarness, type InternalPreviewTabularRequest } from '~/utils/internal-preview-harness'
import { internalEmptyView } from '~/utils/internal-subject-resolver'
import { internalTabularStatusLabels, type InternalTabularStatus } from '~/utils/internal-tabular-status'
import Example, { number, total, type ScrollPosition } from '../sources/data-table-virtual.vue'

// The catalog's titles repeat in the order they are listed; every further copy gets its own copy number.
const titles = createInternalLibraryTitles()
const positions = [
  { value: 'start', label: '처음' },
  { value: 'near-start', label: '15,000번째 근처' },
  { value: 'end', label: '끝' },
]

// The harness is the catalog server: it answers a block of the 100,000 records after its response time, fails or finds none.
const harness = createInternalPreviewHarness((request: InternalPreviewTabularRequest) => {
  const { start, count } = request.access.kind === 'window' ? request.access : { start: 0, count: 100 }
  const rows = Array.from({ length: Math.max(0, Math.min(count, total - start)) }, (_, index) => {
    const id = start + index
    const base = titles[id % titles.length]!
    return {
      kind: 'leaf' as const, id: String(id),
      cells: { callNumber: `${base.callNumber} c.${Math.floor(id / titles.length) + 1}`, title: base.title, branch: base.branch },
    }
  })
  return {
    ...request, rows, viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known' as const, value: total },
    visibleRowCount: { kind: 'known' as const, value: total },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'callNumber', size: 200 }, { id: 'title', grow: 1, minSize: 200 }, { id: 'branch', size: 160 }], headers: [] },
    removedRowIDs: [],
  }
}, { settings: { delayMs: 600 }, empty: internalEmptyView })

const rowCount = ref(0)
const position = ref<ScrollPosition>('start')
const status = ref<InternalTabularStatus>('not-loaded')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalExampleControl v-slot="{ labelId }" label="이동할 위치">
        <UISelect v-model="position" :options="positions" :aria-labelledby="labelId" size="sm" />
      </InternalExampleControl>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:row-count="rowCount" v-model:status="status" :source="harness.read" :position />
    <template #footer>
      <output aria-live="polite">소장 자료 {{ number.format(total) }}건 중 {{ rowCount }}행 렌더링. {{ internalTabularStatusLabels[status] }}</output>
    </template>
  </InternalExample>
</template>
