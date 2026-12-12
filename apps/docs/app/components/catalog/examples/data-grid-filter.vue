<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'
import { computed } from 'vue'

const tracks = [
  { kind: 'leaf', id: 't1', cells: { title: '새벽 두 시의 골목', genre: '발라드' } },
  { kind: 'leaf', id: 't2', cells: { title: '여름밤의 편지', genre: '인디' } },
  { kind: 'leaf', id: 't3', cells: { title: '비 오는 날의 라디오', genre: '어쿠스틱' } },
  { kind: 'leaf', id: 't4', cells: { title: '네온 사인 아래', genre: '인디' } },
] as const
const filterID = 'genre-filter'
const genreOptions = [
  { value: 'all', label: '전체 장르' },
  { value: '발라드', label: '발라드' },
  { value: '인디', label: '인디' },
  { value: '어쿠스틱', label: '어쿠스틱' },
]
const data = useDataGrid({
  source: (request) => {
    const genre = String(request.query.filters.find(filter => filter.id === filterID)?.value ?? '')
    const rows = tracks.filter(row => !genre || row.cells.genre === genre)
    return {
      ...request,
      rows,
      viewRevision: request.requestID,
      matchingLeafCount: { kind: 'known', value: rows.length },
      visibleRowCount: { kind: 'known', value: rows.length },
      columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'title' }, { id: 'genre', capabilities: ['filter'] }], headers: [] },
      removedRowIDs: [],
    }
  },
})
const DataGrid = createDataGridComponents(data)

const genreFilter = computed({
  get() {
    const filter = data.snapshot.value.tabular.state.query.filters.find(filter => filter.id === filterID)
    return String(filter?.value ?? 'all')
  },
  set(genre: string | null) {
    if (genre && genre !== 'all') {
      data.dispatch({ type: 'set-filter', filter: { id: filterID, scope: 'column', columnID: 'genre', predicate: 'equals', value: genre } })
    } else {
      data.dispatch({ type: 'remove-filter', id: filterID })
    }
  },
})
</script>

<template>
  <DataGrid.Provider>
    <DataGrid.Root aria-label="장르 필터">
      <DataGrid.Header>
        <DataGrid.HeaderRow>
          <DataGrid.ColumnHeader column="title">곡명</DataGrid.ColumnHeader>
          <DataGrid.ColumnHeader column="genre">
            <div class="example-column-heading">
              <span class="example-column-heading__label">장르</span>
              <div class="example-column-heading__actions">
                <UITabularFilterPopover label="장르 필터" :controller="data" column="genre" predicate="equals" :id="filterID">
                  <UISelect label="장르 선택" size="sm" content-width="trigger" :options="genreOptions" v-model="genreFilter" />
                </UITabularFilterPopover>
              </div>
            </div>
          </DataGrid.ColumnHeader>
        </DataGrid.HeaderRow>
      </DataGrid.Header>
      <DataGrid.Body>
        <template #default="{ row }">
          <DataGrid.Cell column="title">{{ row.cells.title }}</DataGrid.Cell>
          <DataGrid.Cell column="genre">{{ row.cells.genre }}</DataGrid.Cell>
        </template>
        <template #empty>
          <div role="row">
            <div class="opus-tabular-empty" role="gridcell" aria-colspan="2">일치하는 곡이 없습니다.</div>
          </div>
        </template>
      </DataGrid.Body>
    </DataGrid.Root>
  </DataGrid.Provider>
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
