<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'

const users = [
  { kind: 'leaf', id: '1', cells: { name: '서준', team: '플랫폼' } },
  { kind: 'leaf', id: '2', cells: { name: '지우', team: '운영' } },
  { kind: 'leaf', id: '3', cells: { name: '다현', team: '디자인' } },
  { kind: 'leaf', id: '4', cells: { name: '민지', team: '제품' } },
] as const

const table = useDataTable({
  source: (request) => {
    const rules = request.query.sort
    const rows = rules.length > 0 ? [...users].sort((a, b) => {
      for (const rule of rules) {
        const column = rule.columnID === 'team' ? 'team' : 'name'
        const order = a.cells[column].localeCompare(b.cells[column], 'ko')
        if (order !== 0) return rule.direction === 'ascending' ? order : -order
      }
      return 0
    }) : users
    return {
    ...request,
    rows,
    viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: users.length },
    visibleRowCount: { kind: 'known', value: users.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'name', capabilities: ['sort'] }, { id: 'team', capabilities: ['sort'] }], headers: [] },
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
          <DataTable.ColumnHeader column="name">
            <div class="example-column-heading">
              <span class="example-column-heading__label">이름</span>
              <div class="example-column-heading__actions">
                <DataTable.SortTrigger column="name" aria-label="이름 정렬" />
              </div>
            </div>
          </DataTable.ColumnHeader>
          <DataTable.ColumnHeader column="team">
            <div class="example-column-heading">
              <span class="example-column-heading__label">팀</span>
              <div class="example-column-heading__actions">
                <DataTable.SortTrigger column="team" aria-label="팀 정렬" />
              </div>
            </div>
          </DataTable.ColumnHeader>
        </DataTable.HeaderRow>
      </DataTable.Header>
      <DataTable.Body manual v-slot="{ rows }">
        <UITabularRows>
          <DataTable.Row v-for="row in rows" :key="row.id" :row-i-d="row.id">
            <DataTable.Cell :row-i-d="row.id" column="name">{{ row.cells.name }}</DataTable.Cell>
            <DataTable.Cell :row-i-d="row.id" column="team">{{ row.cells.team }}</DataTable.Cell>
          </DataTable.Row>
        </UITabularRows>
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
