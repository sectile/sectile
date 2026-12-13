<script lang="ts">
export interface ImportReport {
  readonly read: number
  readonly invalid: number
  readonly accepted: number
  readonly rejected: number
}

export type ImportState = 'idle' | 'running' | 'failed' | 'done'

export const sampleCSV = [
  '청구기호,도서명,저자,분류,출판연도',
  '813.7-정21ㅂ,바람이 머무는 서점,정유진,문학,2024',
  '004.7-최09ㅇ,"우리 동네, 열린 데이터",최민재,기술과학,2022',
  '911.05-오33ㅅ,시장의 오래된 장부,오세영,역사,이천이십',
  '999.9-하11ㅎ,짧은 줄,하늘',
  '650.1-문18ㅈ,"한 줄 레시피, 열두 달",문서현,기술과학,2023',
].join('\n')
</script>

<script setup lang="ts">
import { ref } from 'vue'
import {
  createDataTableComponents, createTabularCSVImportAdapter, importTabular, useActionBinding, useDataTable,
  type TabularCSVImportRow,
} from '@sectile/opus'

type Options = NonNullable<Parameters<typeof useDataTable>[0]>

// `source` answers the table with the books it holds now; `commit` hands the valid rows to the service.
const { source, initialView, commit } = defineProps<{
  source: Options['source']
  initialView: Options['initialView']
  commit: (rows: readonly TabularCSVImportRow[]) => Promise<{ readonly accepted: number; readonly rejected: number }>
}>()

const report = defineModel<ImportReport>('report')

// Whether an import is running, failed or finished, for the application to show.
const state = defineModel<ImportState>('state', { default: 'idle' })

const table = useDataTable({
  source,
  initialView,
  defaultAccessState: { kind: 'page', page: 1, itemsPerPage: 50, visibleRowCount: null, pagination: null },
})
const DataTable = createDataTableComponents(table)

const text = ref(sampleCSV)
const running = ref(false)
const failed = ref(false)
const issues = ref<readonly string[]>([])

const categories = ['총류', '철학', '종교', '사회과학', '자연과학', '기술과학', '예술', '언어', '문학', '역사']

// The header names are the labels of the columns; the adapter maps them to the column ids.
const csv = createTabularCSVImportAdapter({
  columns: [
    { id: 'callNumber', label: '청구기호' }, { id: 'title', label: '도서명' }, { id: 'author', label: '저자' },
    { id: 'category', label: '분류' }, { id: 'publishedYear', label: '출판연도' },
  ],
})

// A row that fails here is reported and skipped; the rows around it still import.
const adapter: typeof csv = {
  ...csv,
  validate(row, index) {
    const found = []
    if (!/^\d{4}$/.test(row.publishedYear ?? '')) found.push({ rowIndex: index, columnID: 'publishedYear', code: 'invalid-year', message: '출판연도는 네 자리 숫자여야 합니다.' })
    if (!categories.includes(row.category ?? '')) found.push({ rowIndex: index, columnID: 'category', code: 'unknown-category', message: '알 수 없는 분류입니다.' })
    return found
  },
}

async function run() {
  running.value = true
  failed.value = false
  state.value = 'running'
  issues.value = []
  try {
    const result = await importTabular(text.value, adapter, { commit })
    if (!result.ok) {
      failed.value = true
      state.value = 'failed'
      return
    }
    state.value = 'done'
    const { read, invalid, accepted, rejected, issues: found } = result.value
    report.value = { read, invalid, accepted, rejected }
    // A record that did not parse carries the adapter's own code; the validator's issues carry our messages.
    const reasons: Record<string, string> = { 'column-count': '열 수가 머리글과 다릅니다.' }
    issues.value = found.map(issue => `${issue.rowIndex + 1}번째 도서: ${reasons[issue.code] ?? issue.message ?? issue.code}`)
    table.reload()
  } finally {
    running.value = false
  }
}

// The button shows the wait itself and stays focusable, so a running import does not drop the keyboard's place.
const importBooks = useActionBinding({
  pending: () => running.value,
  canInvoke: () => !running.value,
  invoke: run,
})
</script>

<template>
  <div class="import">
    <UITextField v-model="text" multiline :rows="6" label="가져올 CSV" :spellcheck="false" />
    <div class="import__bar">
      <UIButton size="sm" variant="outline" :action="importBooks">도서 가져오기</UIButton>
      <UIButton size="sm" variant="ghost" :disabled="running" @click="text = sampleCSV">예시로 되돌리기</UIButton>
    </div>
    <p v-if="failed" role="alert">가져오지 못했습니다. 이미 받은 도서는 그대로 남습니다.</p>
    <ul v-if="issues.length > 0" aria-label="건너뛴 도서">
      <li v-for="issue in issues" :key="issue">{{ issue }}</li>
    </ul>
    <div class="catalog" data-opus-tabular-scroll role="region" aria-label="소장 도서 스크롤 영역" tabindex="0">
      <DataTable.Provider>
        <DataTable.Root aria-label="소장 도서">
          <DataTable.Header>
            <DataTable.HeaderRow>
              <DataTable.ColumnHeader column="callNumber">청구기호</DataTable.ColumnHeader>
              <DataTable.ColumnHeader column="title">도서명</DataTable.ColumnHeader>
              <DataTable.ColumnHeader column="author">저자</DataTable.ColumnHeader>
              <DataTable.ColumnHeader column="publishedYear" data-opus-tabular-align="end">출판연도</DataTable.ColumnHeader>
            </DataTable.HeaderRow>
          </DataTable.Header>
          <DataTable.Body v-slot="{ row }">
            <DataTable.Cell column="callNumber" data-opus-tabular-numeric>{{ row.cells.callNumber }}</DataTable.Cell>
            <DataTable.Cell column="title">{{ row.cells.title }}</DataTable.Cell>
            <DataTable.Cell column="author">{{ row.cells.author }}</DataTable.Cell>
            <DataTable.Cell column="publishedYear" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.publishedYear }}</DataTable.Cell>
          </DataTable.Body>
        </DataTable.Root>
      </DataTable.Provider>
    </div>
  </div>
</template>

<style scoped>
.import {
  display: grid;
  gap: var(--opus-space-sm);
}

.import__bar {
  display: flex;
  flex-wrap: wrap;
  gap: var(--opus-space-xs);
}

.catalog {
  max-block-size: 16rem;
}
</style>
