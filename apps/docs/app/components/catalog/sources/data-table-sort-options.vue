<script lang="ts">
export interface SortRule {
  readonly columnID: string
  readonly direction: 'ascending' | 'descending'
}
</script>

<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'
import { watch } from 'vue'

type Options = NonNullable<Parameters<typeof useDataTable>[0]>

// The columns of `source` decide how each header cycles: which direction comes first and whether the sort can be
// cleared. The table only limits how many columns sort at once.
const { source, initialView, ruleLimit = 2 } = defineProps<{
  source: Options['source']
  initialView: Options['initialView']
  ruleLimit?: number
}>()

const sort = defineModel<readonly SortRule[]>('sort', { default: () => [] })

// The table's load status, for the application to show while a sort is on its way or has failed.
const status = defineModel<typeof table.status.value>('status', { default: 'not-loaded' })

const table = useDataTable({
  source,
  initialView,
  sortRuleLimit: ruleLimit,
  defaultAccessState: { kind: 'page', page: 1, itemsPerPage: 8, visibleRowCount: null, pagination: null },
  onQueryChange: query => { sort.value = query.sort },
})
const DataTable = createDataTableComponents(table)

watch(table.status, value => { status.value = value }, { immediate: true })
</script>

<template>
  <div class="catalog" data-opus-tabular-scroll role="region" aria-label="정렬 순서를 정한 도서 스크롤 영역" tabindex="0">
    <DataTable.Provider>
      <DataTable.Root aria-label="소장 도서">
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="title">
              도서명
              <DataTable.SortTrigger column="title" value-kind="text" aria-label="도서명 정렬" />
            </DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="publishedYear" data-opus-tabular-align="end">
              출판연도
              <DataTable.SortTrigger column="publishedYear" value-kind="number" aria-label="출판연도 정렬" />
            </DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="dueDate" data-opus-tabular-align="end">
              반납 예정일
              <DataTable.SortTrigger column="dueDate" value-kind="date" aria-label="반납 예정일 정렬" />
            </DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="loanCount" data-opus-tabular-align="end">
              누적 대출
              <DataTable.SortTrigger column="loanCount" value-kind="number" aria-label="누적 대출 정렬" />
            </DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body>
          <template #default="{ row }">
            <DataTable.Cell column="title" data-opus-tabular-primary>{{ row.cells.title }}</DataTable.Cell>
            <DataTable.Cell column="publishedYear" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.publishedYear }}</DataTable.Cell>
            <DataTable.Cell column="dueDate" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.dueDate ?? '서가에 있음' }}</DataTable.Cell>
            <DataTable.Cell column="loanCount" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.loanCount }}회</DataTable.Cell>
          </template>
        </DataTable.Body>
      </DataTable.Root>
    </DataTable.Provider>
  </div>
</template>
