<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'

const message = defineModel<string>('message', { default: '담당자 편집 버튼을 누른 뒤 서버 값을 바꿔 보세요.' })

let rows = [
  { kind: 'leaf' as const, id: 'site', cells: { service: '웹사이트', owner: '민지' } },
  { kind: 'leaf' as const, id: 'app', cells: { service: '모바일 앱', owner: '서준' } },
]

const grid = useDataGrid({
  source: request => ({
    ...request, rows, viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: rows.length },
    visibleRowCount: { kind: 'known', value: rows.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'service' }, { id: 'owner', capabilities: ['edit'] }], headers: [] },
    removedRowIDs: [],
  }),
  commitValue: ({ changes }) => {
    for (const { cell, value } of changes) {
      rows = rows.map(row => row.id === cell.rowID ? { ...row, cells: { ...row.cells, owner: String(value) } } : row)
      message.value = `${value}(으)로 저장했습니다.`
    }
    grid.reload()
  },
})

const Grid = createDataGridComponents(grid)

function editOwner(rowID: string) {
  grid.dispatch({ type: 'begin-edit', cell: { rowID, columnID: 'owner' } })
}

// 다른 사용자가 같은 셀을 저장한 것처럼 소스의 값을 바꾸고 다시 읽습니다.
function changeOnServer() {
  rows = rows.map(row => row.id === 'site' ? { ...row, cells: { ...row.cells, owner: '하준' } } : row)
  grid.reload()
}
</script>

<template>
  <div>
    <UIButton size="sm" variant="outline" @click="changeOnServer">서버에서 웹사이트 담당자를 하준으로 바꾸기</UIButton>
    <Grid.Provider>
      <Grid.Root aria-label="서비스 담당자">
        <Grid.Header>
          <Grid.HeaderRow>
            <Grid.ColumnHeader column="service">서비스</Grid.ColumnHeader>
            <Grid.ColumnHeader column="owner">담당자</Grid.ColumnHeader>
          </Grid.HeaderRow>
        </Grid.Header>
        <Grid.Body v-slot="{ row }">
          <Grid.Cell column="service">{{ row.cells.service }}</Grid.Cell>
          <Grid.Cell column="owner">
            <!-- 편집하는 동안 소스의 값이 바뀌면 editConflict가 바뀐 값을 알려 주고, 확정할지 취소할지는 사용자가 고릅니다. -->
            <UITabularTextEditor v-slot="{ editConflict, commit, cancel }" column="owner" :aria-label="`${row.cells.service} 새 담당자`">
              <span v-if="editConflict" class="conflict-editor">
                <span>서버 값이 {{ editConflict.sourceValue }}(으)로 바뀌었습니다.</span>
                <UIButton size="sm" variant="outline" @click="commit()">내 값으로 저장</UIButton>
                <UIButton size="sm" variant="ghost" @click="cancel()">편집 취소</UIButton>
              </span>
            </UITabularTextEditor>
            <UITabularEditTrigger :aria-label="`${row.cells.service} 담당자 편집, 현재 ${row.cells.owner}`" @click="editOwner(row.id)">
              {{ row.cells.owner }}
            </UITabularEditTrigger>
          </Grid.Cell>
        </Grid.Body>
      </Grid.Root>
    </Grid.Provider>
  </div>
</template>

<style scoped>
.conflict-editor {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-xs);
}
</style>
