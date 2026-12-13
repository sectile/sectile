<script lang="ts">
export interface RankedBook {
  readonly id: string
  readonly title: string
  readonly loans: number
}
</script>

<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'
import { watch } from 'vue'

// `ranking` is the latest result of the service the page polls, already ordered from the most loaned book.
const { ranking } = defineProps<{ ranking: readonly RankedBook[] }>()

const table = useDataTable({
  source: request => {
    // The rank column has no data of its own: the cell shows the row's position, so its value stays null.
    const rows = ranking.map(({ id, title, loans }) => ({ id, kind: 'leaf' as const, cells: { rank: null, title, loans } }))
    return {
      ...request, rows, viewRevision: request.requestID,
      matchingLeafCount: { kind: 'known', value: rows.length },
      visibleRowCount: { kind: 'known', value: rows.length },
      columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'rank' }, { id: 'title' }, { id: 'loans' }], headers: [] },
      removedRowIDs: [],
    }
  },
})

const DataTable = createDataTableComponents(table)

// A row keeps its ID, so a book that changes place is the same row in its new position.
watch(() => ranking, () => table.reload())
</script>

<template>
  <div data-opus-tabular-scroll tabindex="0" role="region" aria-label="이번 주 인기 도서 순위 스크롤 영역">
    <DataTable.Provider>
      <DataTable.Root aria-label="이번 주 인기 도서 순위">
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="rank" data-opus-tabular-align="end">순위</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="title">도서명</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="loans" data-opus-tabular-align="end">대출 건수</DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body manual v-slot="{ rows: ranked }">
          <UITabularRows>
            <DataTable.Row v-for="(row, index) in ranked" :key="row.id" :row-i-d="row.id">
              <DataTable.Cell :row-i-d="row.id" column="rank" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ index + 1 }}</DataTable.Cell>
              <DataTable.Cell :row-i-d="row.id" column="title" data-opus-tabular-primary>{{ row.cells.title }}</DataTable.Cell>
              <DataTable.Cell :row-i-d="row.id" column="loans" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.loans }}회</DataTable.Cell>
            </DataTable.Row>
          </UITabularRows>
        </DataTable.Body>
      </DataTable.Root>
    </DataTable.Provider>
  </div>
</template>
