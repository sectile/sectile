<script setup lang="ts">
import { createDataTableComponents, createTabularPredicates, useDataTable } from '@sectile/opus'

const users = [
  { kind: 'leaf', id: '1', cells: { name: '민지', team: '디자인' } },
  { kind: 'leaf', id: '2', cells: { name: '서준', team: '개발' } },
] as const

function readNameFilter(filters: readonly { id: string; value?: unknown }[]) {
  return String(filters.find(filter => filter.id === 'name-search')?.value ?? '')
}

// The built-in text predicates also match Korean initials, so 'ㅅㅈ' finds 서준.
const predicates = createTabularPredicates()

const table = useDataTable({
  source: (request) => {
    const rows = users.filter((row) => request.query.filters.every(filter => predicates.contains(row, filter, (record, columnID) => record.cells[columnID as 'name' | 'team'])))
    return {
      ...request,
      rows,
      viewRevision: request.requestID,
      matchingLeafCount: { kind: 'known', value: rows.length },
      visibleRowCount: { kind: 'known', value: rows.length },
      columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'name', capabilities: ['filter'] }, { id: 'team' }], headers: [] },
      removedRowIDs: [],
    }
  },
})
const DataTable = createDataTableComponents(table)
</script>

<template>
  <DataTable.Provider>
    <DataTable.Root>
      <DataTable.Caption>사용자</DataTable.Caption>
      <DataTable.Header>
        <DataTable.HeaderRow>
          <DataTable.ColumnHeader column="name" v-slot="{ query }">
            <div class="example-column-heading">
              <span class="example-column-heading__label">이름</span>
              <div class="example-column-heading__actions">
                <UITabularFilterPopover
                  label="이름 필터"
                  :value="readNameFilter(query.filters)"
                >
                  <DataTable.FilterControl
                    scope="column"
                    column="name"
                    id="name-search"
                    predicate="contains"
                    aria-label="이름 검색"
                    placeholder="이름 입력"
                    class="opus-field-control"
                    data-opus-control-size="sm"
                  />
                </UITabularFilterPopover>
              </div>
            </div>
          </DataTable.ColumnHeader>
          <DataTable.ColumnHeader column="team">팀</DataTable.ColumnHeader>
        </DataTable.HeaderRow>
      </DataTable.Header>
      <DataTable.Body>
        <template #default="{ row }">
          <DataTable.Cell column="name">{{ row.cells.name }}</DataTable.Cell>
          <DataTable.Cell column="team">{{ row.cells.team }}</DataTable.Cell>
        </template>
        <template #empty>
          <tr><td class="opus-tabular-empty" colspan="2">일치하는 사용자가 없습니다.</td></tr>
        </template>
      </DataTable.Body>
    </DataTable.Root>
  </DataTable.Provider>
</template>

<style scoped>
.example-column-heading,
.example-column-heading__actions {
  display: flex;
  align-items: center;
  gap: var(--opus-space-xs);
}

.example-column-heading,
.example-column-heading__label {
  min-inline-size: 0;
}

.example-column-heading__actions {
  flex: none;
  block-size: 1lh;
}
</style>
