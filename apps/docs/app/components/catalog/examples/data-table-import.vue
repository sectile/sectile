<script setup lang="ts">
import type { TabularCSVImportRow } from '@sectile/opus'
import { ref } from 'vue'
import type { InternalLibraryCategory, InternalLibraryTitle } from '~/data/internal-subject-library'
import { createInternalLibraryTitles, internalLibraryColumns } from '~/data/internal-subjects'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import { createInternalFlatView } from '~/utils/internal-subject-resolver'
import Example, { type ImportReport, type ImportState } from '../sources/data-table-import.vue'

const records: InternalLibraryTitle[] = [...createInternalLibraryTitles(10)]
const visible = ['callNumber', 'title', 'author', 'publishedYear']
const view = () => createInternalFlatView(records, internalLibraryColumns, { visible, access: { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } })
let flat = view()

// The harness is the library's service: it takes the valid rows, adds them to the catalog and answers how many it took.
const harness = createInternalPreviewHarness<readonly TabularCSVImportRow[], { accepted: number; rejected: number }>(
  rows => ({ accepted: rows.length, rejected: 0 }),
  { settings: { delayMs: 600 }, empty: () => ({ accepted: 0, rejected: 0 }) },
)

// The service adds as many rows as its answer says it took, so a failed or empty answer leaves the catalog as it was.
async function commit(rows: readonly TabularCSVImportRow[]) {
  const answer = await harness.read(rows)
  for (const row of rows.slice(0, answer.accepted)) {
    records.push({
      id: `import-${records.length + 1}`, callNumber: row.callNumber ?? '', title: row.title ?? '', author: row.author ?? '',
      category: (row.category ?? '총류') as InternalLibraryCategory, publishedYear: Number(row.publishedYear), branch: '중앙도서관',
      status: '정리 중', dueDate: null, loanCount: 0,
    })
  }
  // A new resolver reads the new rows; a resolver keeps the order it computed for a query.
  if (answer.accepted > 0) flat = view()
  return answer
}

const report = ref<ImportReport>()
const state = ref<ImportState>('idle')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:report="report" v-model:state="state" :source="request => flat.resolve(request)" :initial-view="flat.initialView" :commit />
    <template #footer>
      <output aria-live="polite">
        <template v-if="state === 'running'">CSV의 도서를 가져오는 중입니다</template>
        <template v-else-if="state === 'failed'">가져오지 못했습니다. 이미 받은 도서는 그대로 남습니다</template>
        <template v-else-if="report">{{ report.read }}행을 읽어 {{ report.accepted }}행을 가져오고 {{ report.invalid }}행은 건너뛰었습니다{{ report.accepted === 0 && report.read > report.invalid ? '. 서비스가 받은 도서가 없습니다' : '' }}</template>
        <template v-else>가져오기를 눌러 CSV의 도서를 소장 도서에 더해 보세요</template>
      </output>
    </template>
  </InternalExample>
</template>
