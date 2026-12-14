<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'
import { watch } from 'vue'

type Options = NonNullable<Parameters<typeof useDataGrid>[0]>

const { resolve, initialView, query, commit, reloadRequest = 0 } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
  commit: (rowID: string, columnID: string, value: unknown) => Promise<void>
  /** Counts how many times the service changed behind the grid; each change asks the grid to read again. */
  reloadRequest?: number
}>()

const message = defineModel<string>('message', { default: '곡명 편집 버튼을 누른 뒤 서버 값을 바꿔 보세요.' })

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const grid = useDataGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
  commitValue: async ({ changes }) => {
    message.value = '저장하는 중입니다.'
    for (const { cell, value } of changes) {
      await commit(cell.rowID, cell.columnID, value)
      message.value = `${value}(으)로 저장했습니다.`
    }
    grid.reload()
  },
  onCommitError: (error: unknown) => { message.value = `저장하지 못했습니다. ${error instanceof Error ? error.message : ''}`.trim() },
})

watch(() => reloadRequest, () => grid.reload())

// The edit session holds the source's new value while the person still has the editor open.
let conflictMessage = ''
watch(() => grid.snapshot.value.edit, edit => {
  if (edit.kind === 'editing' && edit.conflict) {
    conflictMessage = `서버 값이 ${edit.conflict.sourceValue}(으)로 바뀌었습니다. 내 값으로 저장하거나 편집을 취소할 수 있습니다.`
    message.value = conflictMessage
  } else if (edit.kind === 'navigation' && message.value === conflictMessage) {
    // The session ended without a saved value, so the person canceled and the source keeps its own value.
    message.value = '편집을 취소했습니다. 서버의 값을 그대로 둡니다.'
  }
})

const DataGrid = createDataGridComponents(grid)
</script>

<template>
  <div class="tracks" data-opus-tabular-scroll role="region" aria-label="곡명 편집 스크롤 영역" tabindex="0">
    <DataGrid.Provider>
      <DataGrid.Root aria-label="곡 목록">
        <DataGrid.Header>
          <DataGrid.HeaderRow>
            <DataGrid.ColumnHeader column="title">곡명</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="artist">아티스트</DataGrid.ColumnHeader>
          </DataGrid.HeaderRow>
        </DataGrid.Header>
        <DataGrid.Body v-slot="{ row }">
          <DataGrid.Cell column="title">
            <!-- When the source's value changes while the editor is open, editConflict carries the new value and the person chooses.
                 `blur="keep"` leaves the edit open when focus moves to the button that changes the server value. -->
            <UITabularTextEditor v-slot="{ editConflict, commit: save, cancel }" column="title" blur="keep" :aria-label="`${row.cells.title} 새 곡명`">
              <span v-if="editConflict" class="conflict-editor">
                <span>서버 값이 {{ editConflict.sourceValue }}(으)로 바뀌었습니다.</span>
                <UIButton size="sm" variant="outline" @click="save()">내 값으로 저장</UIButton>
                <UIButton size="sm" variant="ghost" @click="cancel()">편집 취소</UIButton>
              </span>
            </UITabularTextEditor>
            <UITabularEditTrigger :aria-label="`${row.cells.title} 곡명 편집`" @click="grid.dispatch({ type: 'begin-edit', cell: { rowID: row.id, columnID: 'title' } })">
              {{ row.cells.title }}
            </UITabularEditTrigger>
          </DataGrid.Cell>
          <DataGrid.Cell column="artist">{{ row.cells.artist }}</DataGrid.Cell>
        </DataGrid.Body>
      </DataGrid.Root>
    </DataGrid.Provider>
  </div>
</template>

<style scoped>
.tracks {
  block-size: 20rem;
}

.conflict-editor {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-xs);
}
</style>
