<script setup lang="ts">
import type { TabularCSVImportRow } from '@sectile/opus'
import { ref } from 'vue'
import type { InternalLibraryCategory, InternalLibraryTitle } from '~/data/internal-subject-library'
import { createInternalLibraryTitles, internalLibraryColumns } from '~/data/internal-subjects'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import { createInternalFlatView } from '~/utils/internal-subject-resolver'
import Example, { type ImportReport } from '../sources/data-table-import.vue'

const records: InternalLibraryTitle[] = [...createInternalLibraryTitles(10)]
const visible = ['callNumber', 'title', 'author', 'publishedYear']
const view = () => createInternalFlatView(records, internalLibraryColumns, { visible, access: { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } })
let flat = view()

// The harness is the library's service: it takes the valid rows, adds them to the catalog and answers how many it took.
const harness = createInternalPreviewHarness<readonly TabularCSVImportRow[], { accepted: number; rejected: number }>(rows => {
  for (const row of rows) {
    records.push({
      id: `import-${records.length + 1}`, callNumber: row.callNumber ?? '', title: row.title ?? '', author: row.author ?? '',
      category: (row.category ?? '총류') as InternalLibraryCategory, publishedYear: Number(row.publishedYear), branch: '중앙도서관',
      status: '정리 중', dueDate: null, loanCount: 0,
    })
  }
  // A new resolver reads the new rows; a resolver keeps the order it computed for a query.
  flat = view()
  return { accepted: rows.length, rejected: 0 }
}, { settings: { delayMs: 600 }, empty: () => ({ accepted: 0, rejected: 0 }) })

const report = ref<ImportReport>()
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:report="report" :source="request => flat.resolve(request)" :initial-view="flat.initialView" :commit="rows => harness.read(rows)" />
    <template #footer>
      <output aria-live="polite">
        <template v-if="report">{{ report.read }}행을 읽어 {{ report.accepted }}행을 가져오고 {{ report.invalid }}행은 건너뛰었습니다</template>
        <template v-else>가져오기를 눌러 CSV의 도서를 소장 도서에 더해 보세요</template>
      </output>
    </template>
  </InternalExample>
</template>
