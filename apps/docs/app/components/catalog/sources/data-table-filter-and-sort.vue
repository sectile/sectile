<script lang="ts">
export interface SortRule {
  readonly columnID: string
  readonly direction: 'ascending' | 'descending'
}
</script>

<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'
import { watch, watchEffect } from 'vue'

type Options = NonNullable<Parameters<typeof useDataTable>[0]>

// `source` applies the filters and then the sort rules of the same query, so a filter change keeps the sort.
const { source, initialView } = defineProps<{
  source: Options['source']
  initialView: Options['initialView']
}>()

const sort = defineModel<readonly SortRule[]>('sort', { default: () => [] })

const rowCount = defineModel<number>('rowCount')

const table = useDataTable({
  source,
  initialView,
  defaultAccessState: { kind: 'page', page: 1, itemsPerPage: 8, visibleRowCount: null, pagination: null },
  onQueryChange: query => { sort.value = query.sort },
})
const DataTable = createDataTableComponents(table)

// The table's load status, for the application to show while a change is on its way or has failed.
const status = defineModel<typeof table.status.value>('status', { default: 'not-loaded' })

watch(table.status, value => { status.value = value }, { immediate: true })

watchEffect(() => {
  const state = table.acceptedViewState.value
  const count = state.kind === 'none' ? undefined : state.view.matchingLeafCount
  rowCount.value = count?.kind === 'known' ? count.value : undefined
})

const categories = ['총류', '철학', '종교', '사회과학', '자연과학', '기술과학', '예술', '언어', '문학', '역사'].map(value => ({ value, label: value }))
const statuses = ['대출 가능', '대출 중', '예약 있음', '정리 중'].map(value => ({ value, label: value }))
</script>

<template>
  <div class="catalog" data-opus-tabular-scroll role="region" aria-label="필터와 정렬을 적용한 도서 스크롤 영역" tabindex="0">
    <DataTable.Provider>
      <DataTable.Root aria-label="소장 도서">
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="title">도서명</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="category">
              분류
              <UITabularFilterPopover label="분류 필터" :controller="table" column="category" kind="multiple" :options="categories" />
            </DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="status">
              대출 상태
              <UITabularFilterPopover label="대출 상태 필터" :controller="table" column="status" kind="choice" :options="statuses" />
            </DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="loanCount" data-opus-tabular-align="end">
              누적 대출
              <DataTable.SortTrigger column="loanCount" aria-label="누적 대출 정렬" />
            </DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body>
          <template #default="{ row }">
            <DataTable.Cell column="title" data-opus-tabular-primary>{{ row.cells.title }}</DataTable.Cell>
            <DataTable.Cell column="category">{{ row.cells.category }}</DataTable.Cell>
            <DataTable.Cell column="status">
              <UIBadge dot :tone="row.cells.status === '대출 가능' ? 'success' : row.cells.status === '정리 중' ? 'neutral' : 'warning'">{{ row.cells.status }}</UIBadge>
            </DataTable.Cell>
            <DataTable.Cell column="loanCount" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.loanCount }}회</DataTable.Cell>
          </template>
        </DataTable.Body>
      </DataTable.Root>
    </DataTable.Provider>
  </div>
</template>
