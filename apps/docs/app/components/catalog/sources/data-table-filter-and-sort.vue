<script lang="ts">
export const categories = ['문학', '역사', '사회과학', '자연과학', '기술과학', '예술'].map(value => ({ value, label: value }))
export const statuses = ['대출 가능', '대출 중', '예약 있음', '정리 중'].map(value => ({ value, label: value }))
</script>

<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'
import { watchEffect } from 'vue'

type Options = NonNullable<Parameters<typeof useDataTable>[0]>

// `source` applies the filters and then the sort rules of the same query, so a filter change keeps the sort.
const { source, initialView } = defineProps<{
  source: Options['source']
  initialView: Options['initialView']
}>()

const table = useDataTable({
  source,
  initialView,
  defaultAccessState: { kind: 'page', page: 1, itemsPerPage: 8, visibleRowCount: null, pagination: null },
})
const DataTable = createDataTableComponents(table)

const rowCount = defineModel<number>('rowCount')

watchEffect(() => {
  const state = table.acceptedViewState.value
  const count = state.kind === 'none' ? undefined : state.view.matchingLeafCount
  rowCount.value = count?.kind === 'known' ? count.value : undefined
})

const asStrings = (value: unknown): string[] => Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []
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
              <UITabularFilterPopover label="분류 필터" :controller="table" column="category" predicate="one-of" v-slot="{ value, setValue }">
                <UICheckboxGroup
                  :model-value="asStrings(value)"
                  :options="categories"
                  aria-label="분류 선택"
                  @update:model-value="selected => setValue(selected.length ? selected : null)"
                />
              </UITabularFilterPopover>
            </DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="status">
              대출 상태
              <UITabularFilterPopover label="대출 상태 필터" :controller="table" column="status" predicate="equals" v-slot="{ value, setValue }">
                <UIRadioGroup
                  :model-value="typeof value === 'string' ? value : 'all'"
                  :options="[{ value: 'all', label: '모든 상태' }, ...statuses]"
                  aria-label="대출 상태 선택"
                  @update:model-value="status => setValue(status === 'all' ? null : status)"
                />
              </UITabularFilterPopover>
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
          <template #empty>
            <tr v-if="rowCount === 0"><td class="opus-tabular-empty" colspan="4">조건에 맞는 도서가 없습니다.</td></tr>
          </template>
        </DataTable.Body>
      </DataTable.Root>
    </DataTable.Provider>
  </div>
</template>
