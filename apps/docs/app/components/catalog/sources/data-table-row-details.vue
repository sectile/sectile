<script lang="ts">
export const rows = [
  { kind: 'leaf', id: 'BK-018', cells: { name: '새벽의 도서관', loanCount: 1840, note: '중앙도서관 문학 서가에 있으며 올해 가장 많이 대출된 소설입니다.' } },
  { kind: 'leaf', id: 'BK-027', cells: { name: '골목길 지도 읽기', loanCount: 612, note: '동백분관 사회과학 서가에 있고 지역 연구 모임에서 자주 찾습니다.' } },
  { kind: 'leaf', id: 'BK-031', cells: { name: '바다를 건너는 새', loanCount: 320, note: '물빛분관 자연과학 서가에 있으며 어린이 독서 모임 추천 도서입니다.' } },
] as const
</script>

<script setup lang="ts">
import { ArrowUpRight, BookOpen } from '@lucide/vue'
import { createDataTableComponents, useDataTable } from '@sectile/opus'

const opened = defineModel<(typeof rows)[number]>('opened')

const number = new Intl.NumberFormat('ko-KR')

const table = useDataTable({
  source: request => ({
    ...request, rows, viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: rows.length },
    visibleRowCount: { kind: 'known', value: rows.length },
    columnSchema: {
      revision: request.columnSchemaRevision,
      columns: [{ id: 'name' }, { id: 'loanCount' }, { id: 'note' }], headers: [],
    },
    removedRowIDs: [],
  }),
})

const DataTable = createDataTableComponents(table)
</script>

<template>
  <DataTable.Provider>
    <DataTable.Root aria-label="인기 도서">
      <DataTable.Header>
        <DataTable.HeaderRow>
          <DataTable.ColumnHeader column="name">도서명</DataTable.ColumnHeader>
          <DataTable.ColumnHeader column="loanCount" data-opus-tabular-align="end">누적 대출</DataTable.ColumnHeader>
          <DataTable.ColumnHeader column="note" data-opus-tabular-align="end">상세</DataTable.ColumnHeader>
        </DataTable.HeaderRow>
      </DataTable.Header>
      <DataTable.Body v-slot="{ row }">
        <DataTable.Cell column="name">
          <span class="example-label">
            <span class="example-label__icon" aria-hidden="true"><BookOpen /></span>
            <span class="example-label__text">
              <strong>{{ row.cells.name }}</strong>
              <span class="example-label__detail">{{ String(row.id) }}</span>
            </span>
          </span>
        </DataTable.Cell>
        <DataTable.Cell column="loanCount" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ number.format(row.cells.loanCount) }}회</DataTable.Cell>
        <DataTable.Cell column="note" data-opus-tabular-align="end">
          <UIToggleButton size="sm" variant="ghost" :icon="ArrowUpRight" :label="`${row.cells.name} 상세`"
            :model-value="opened?.id === row.id" @update:model-value="pressed => { opened = pressed ? rows.find(item => item.id === row.id) : undefined }" />
        </DataTable.Cell>
      </DataTable.Body>
    </DataTable.Root>
  </DataTable.Provider>
</template>

<style scoped>
.example-label {
  display: inline-flex;
  align-items: center;
  gap: var(--opus-space-sm);
  min-inline-size: 0;
}

.example-label__icon {
  display: inline-grid;
  flex: none;
  place-items: center;
  inline-size: 1.75rem;
  aspect-ratio: 1;
  border-radius: var(--opus-radius-sm);
  background: var(--opus-color-accent-soft);
  color: var(--opus-color-accent-ink);
}

.example-label__icon > svg {
  inline-size: 1rem;
  block-size: 1rem;
  stroke-width: 2;
}

.example-label__text {
  display: inline-flex;
  align-items: baseline;
  gap: var(--opus-space-sm);
  min-inline-size: 0;
  white-space: nowrap;
}

:where(.example-label strong) {
  font-weight: 650;
}

.example-label__detail {
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-metadata);
}
</style>
