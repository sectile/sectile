<script setup lang="ts">
import { createDataGridComponents, useDataGrid, useDataGridContext } from '@sectile/opus'
import { defineComponent, h } from 'vue'

const artists = ['해무', '푸른밤', '안녕 오월', '소금유리']
const genres = ['발라드', '인디', '어쿠스틱', '시티팝']
const tasks = Array.from({ length: 40 }, (_, index) => ({
  kind: 'leaf' as const, id: `track-${index + 1}`,
  cells: { task: `수록곡 ${index + 1}`, owner: artists[index % 4]!, state: genres[index % 4]! },
}))

const grid = useDataGrid({
  defaultAccessState: { kind: 'page', page: 1, itemsPerPage: tasks.length, visibleRowCount: null, pagination: null },
  source: (request) => ({
    ...request,
    rows: tasks,
    viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: tasks.length },
    visibleRowCount: { kind: 'known', value: tasks.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'task' }, { id: 'owner' }, { id: 'state' }], headers: [] },
    removedRowIDs: [],
  }),
})
const DataGrid = createDataGridComponents(grid)

const columnNames: Record<string, string> = { task: '곡명', owner: '아티스트', state: '장르' }

const KeyboardSummary = defineComponent({
  setup() {
    const { snapshot, rowSelection } = useDataGridContext()
    return () => {
      const current = snapshot.value.cursor.current
      const address = current && 'columnID' in current ? current : null
      const row = tasks.find(task => task.id === address?.rowID)
      const value = rowSelection.value
      const selected = value.kind === 'explicit-rows' ? value.rowIDs.length : tasks.length - value.excludedRowIDs.length
      return h('p', { 'aria-live': 'polite' }, [
        row && address ? `${row.cells.task} 행의 ${columnNames[address.columnID]} 셀` : '현재 셀 없음',
        `, ${selected}개 행 선택`,
      ])
    }
  },
})
</script>

<template>
  <div>
    <DataGrid.Provider>
      <div class="task-scroll" data-opus-tabular-scroll>
        <DataGrid.Root aria-label="수록곡 목록">
          <DataGrid.Header>
            <DataGrid.HeaderRow>
              <DataGrid.ColumnHeader column="task">곡명</DataGrid.ColumnHeader>
              <DataGrid.ColumnHeader column="owner">아티스트</DataGrid.ColumnHeader>
              <DataGrid.ColumnHeader column="state">장르</DataGrid.ColumnHeader>
            </DataGrid.HeaderRow>
          </DataGrid.Header>
          <DataGrid.Body v-slot="{ row }">
            <DataGrid.Cell column="task">{{ row.cells.task }}</DataGrid.Cell>
            <DataGrid.Cell column="owner">{{ row.cells.owner }}</DataGrid.Cell>
            <DataGrid.Cell column="state">{{ row.cells.state }}</DataGrid.Cell>
          </DataGrid.Body>
        </DataGrid.Root>
      </div>
      <KeyboardSummary />
    </DataGrid.Provider>
    <dl class="key-map">
      <div><dt><kbd>방향키</kbd></dt><dd>셀 이동</dd></div>
      <div><dt><kbd>Home</kbd> <kbd>End</kbd></dt><dd>행의 처음과 끝</dd></div>
      <div><dt><kbd>Ctrl</kbd> + <kbd>Home</kbd> <kbd>End</kbd></dt><dd>첫 셀과 마지막 셀</dd></div>
      <div><dt><kbd>PageUp</kbd> <kbd>PageDown</kbd></dt><dd>한 화면만큼 이동</dd></div>
      <div><dt><kbd>Space</kbd></dt><dd>현재 행 선택 전환</dd></div>
      <div><dt><kbd>Shift</kbd> + <kbd>↑</kbd> <kbd>↓</kbd></dt><dd>선택 범위 넓히기</dd></div>
      <div><dt><kbd>Ctrl</kbd> + <kbd>A</kbd></dt><dd>일치하는 모든 행 선택</dd></div>
    </dl>
  </div>
</template>

<style scoped>
.task-scroll {
  max-block-size: 14rem;
}

.key-map {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
  gap: var(--opus-space-xs) var(--opus-space-md);
  margin-block: var(--opus-space-md) 0;
}

.key-map div {
  display: flex;
  gap: var(--opus-space-sm);
}

.key-map dd {
  margin: 0;
  color: var(--opus-color-text-muted);
}
</style>
