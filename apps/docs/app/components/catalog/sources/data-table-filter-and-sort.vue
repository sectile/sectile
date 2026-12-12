<script setup lang="ts">
import { createDataTableComponents, createTabularSource, useDataTable } from '@sectile/opus'
import { watchEffect } from 'vue'

const expenseRequests = [
  { kind: 'leaf', id: 'B-121', cells: { title: '새벽의 도서관', status: '대출 중', amount: 1840 } },
  { kind: 'leaf', id: 'B-122', cells: { title: '골목길 지도 읽기', status: '대출 가능', amount: 612 } },
  { kind: 'leaf', id: 'B-123', cells: { title: '바다를 건너는 새', status: '대출 중', amount: 320 } },
  { kind: 'leaf', id: 'B-124', cells: { title: '느리게 걷는 계절', status: '대출 중', amount: 85 } },
  { kind: 'leaf', id: 'B-125', cells: { title: '달빛 아래의 수학', status: '대출 가능', amount: 220 } },
  { kind: 'leaf', id: 'B-126', cells: { title: '처음 배우는 제빵', status: '대출 가능', amount: 640 } },
  { kind: 'leaf', id: 'B-127', cells: { title: '지도에 없는 마을', status: '대출 중', amount: 175 } },
  { kind: 'leaf', id: 'B-128', cells: { title: '지역 도서관 운영과 접근성 검증 사례를 정리한 실무 안내서', status: '대출 가능', amount: 48 } },
] as const

const source = createTabularSource({
  columns: [{ id: 'title', capabilities: ['filter'] }, { id: 'status', capabilities: ['filter'] }, { id: 'amount', capabilities: ['sort'] }],
  source: {
    read({ query }) {
      const status = query.filters.find(filter => filter.id === 'status')?.value
      const itemIDs = query.filters.find(filter => filter.id === 'title')?.value
      const sort = query.sort.find(entry => entry.columnID === 'amount')
      const rows = expenseRequests.filter(row =>
        (!status || row.cells.status === status) && (!Array.isArray(itemIDs) || itemIDs.includes(row.id)))
      if (sort) {
        const direction = sort.direction === 'ascending' ? 1 : -1
        rows.sort((a, b) => direction * (a.cells.amount - b.cells.amount))
      }
      return { rows }
    },
  },
})

const table = useDataTable({ source })

const rowCount = defineModel<number>('rowCount')

watchEffect(() => {
  const state = table.acceptedViewState.value
  rowCount.value = state.kind === 'none' ? undefined : state.view.rows.length
})

const statusOptions = [
  { value: 'all', label: '모든 상태' },
  { value: '대출 가능', label: '대출 가능' },
  { value: '대출 중', label: '대출 중' },
]
const itemOptions = expenseRequests.map(row => ({ value: row.id, label: row.cells.title }))

const number = new Intl.NumberFormat('ko-KR')

const DataTable = createDataTableComponents(table)

const asStrings = (value: unknown): string[] => Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []
</script>

<template>
  <DataTable.Provider>
    <div data-opus-tabular-scroll tabindex="0" role="region" aria-label="도서 대출 표 스크롤 영역">
      <DataTable.Root aria-label="도서 대출 현황">
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="title">
              <div class="example-column-heading">
                <span class="example-column-heading__label">도서명</span>
                <div class="example-column-heading__actions">
                  <UITabularFilterPopover label="도서명 필터" :controller="table" column="title" predicate="one-of" v-slot="{ value, setValue }">
                    <UICheckboxGroup
                      :model-value="asStrings(value)"
                      :options="itemOptions"
                      aria-label="도서명 선택"
                      @update:model-value="ids => setValue(ids.length ? ids : null)"
                    />
                  </UITabularFilterPopover>
                </div>
              </div>
            </DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="status">
              <div class="example-column-heading">
                <span class="example-column-heading__label">대출 상태</span>
                <div class="example-column-heading__actions">
                  <UITabularFilterPopover label="대출 상태 필터" :controller="table" column="status" predicate="equals" v-slot="{ value, setValue }">
                    <UIRadioGroup
                      :model-value="typeof value === 'string' ? value : 'all'"
                      :options="statusOptions"
                      aria-label="대출 상태 선택"
                      @update:model-value="status => setValue(status === 'all' ? null : status)"
                    />
                  </UITabularFilterPopover>
                </div>
              </div>
            </DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="amount" data-opus-tabular-align="end">
              <div class="example-column-heading amount-heading">
                <span class="example-column-heading__label">누적 대출</span>
                <div class="example-column-heading__actions">
                  <DataTable.SortTrigger column="amount" aria-label="누적 대출 정렬" />
                </div>
              </div>
            </DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body>
          <template #default="{ row }">
            <DataTable.Cell column="title">{{ row.cells.title }}</DataTable.Cell>
            <DataTable.Cell column="status">
              <UIBadge dot :tone="row.cells.status === '대출 가능' ? 'success' : 'warning'">
                {{ row.cells.status }}
              </UIBadge>
            </DataTable.Cell>
            <DataTable.Cell column="amount" class="amount-cell" data-opus-tabular-align="end" data-opus-tabular-numeric>
              {{ number.format(row.cells.amount) }}회
            </DataTable.Cell>
          </template>
          <template #empty>
            <tr v-if="rowCount === 0"><td class="opus-tabular-empty" colspan="3">조건에 맞는 도서가 없습니다.</td></tr>
          </template>
        </DataTable.Body>
      </DataTable.Root>
    </div>
  </DataTable.Provider>
</template>

<style scoped>
.amount-heading {
  justify-content: flex-end;
}

.amount-cell,
.example-column-heading__label {
  white-space: nowrap;
}

.example-column-heading,
.example-column-heading__actions {
  display: flex;
  align-items: center;
  gap: var(--opus-space-xs);
}

.example-column-heading__actions {
  flex: none;
  block-size: 1lh;
}
</style>
