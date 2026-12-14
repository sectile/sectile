<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { createDataTreeGridComponents, useDataTreeGrid } from '@sectile/opus'

type Options = NonNullable<Parameters<typeof useDataTreeGrid>[0]>

// `commit` saves one new room name on the service. It resolves once the service has it and rejects when it refuses.
const { resolve, initialView, query, commit, defaultExpansion = [] } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
  commit: (roomID: string, name: string) => Promise<void>
  defaultExpansion?: readonly string[]
}>()

const message = defineModel<string>('message', { default: '' })

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const tree = useDataTreeGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
  defaultExpansion,
  // A thrown error marks the cell `save-failed`; after a saved value the grid reads the source again.
  commitValue: async ({ changes }) => {
    message.value = '저장하는 중입니다.'
    for (const { cell, value } of changes) {
      if (cell.columnID !== 'roomType') continue
      await commit(cell.rowID, String(value ?? ''))
      message.value = `객실 이름을 ${String(value ?? '')}(으)로 저장했습니다.`
    }
    tree.reload()
  },
  // A rejected save leaves the old name in the cell; the message tells why.
  onCommitError: (error: unknown) => { message.value = `저장하지 못했습니다. ${error instanceof Error ? error.message : ''}`.trim() },
})

const DataTreeGrid = createDataTreeGridComponents(tree)

function rename(rowID: string) {
  tree.dispatch({ type: 'begin-edit', cell: { rowID, columnID: 'roomType' } })
}

const won = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 })
</script>

<template>
  <div class="rename" data-opus-tabular-scroll role="region" aria-label="객실 이름 편집 스크롤 영역" tabindex="0">
    <DataTreeGrid.Provider v-slot="{ query: current }">
      <DataTreeGrid.Root aria-label="숙소별 객실">
        <DataTreeGrid.Header>
          <DataTreeGrid.HeaderRow>
            <DataTreeGrid.ColumnHeader column="property">지역과 숙소</DataTreeGrid.ColumnHeader>
            <DataTreeGrid.ColumnHeader column="roomType">객실 이름</DataTreeGrid.ColumnHeader>
            <DataTreeGrid.ColumnHeader column="nightlyRate" data-opus-tabular-align="end">1박 요금</DataTreeGrid.ColumnHeader>
          </DataTreeGrid.HeaderRow>
        </DataTreeGrid.Header>
        <DataTreeGrid.Body v-slot="{ row }">
          <DataTreeGrid.Cell column="property" data-opus-tree-column>
            <DataTreeGrid.RowDisclosure v-if="row.kind === 'group'" :aria-label="`${row.cells[current.groups[row.depth]!.columnID]} 펼치기 또는 접기`">
              <ChevronRight aria-hidden="true" />
            </DataTreeGrid.RowDisclosure>
            {{ row.kind === 'group' ? row.cells[current.groups[row.depth]!.columnID] : row.cells.property }}
          </DataTreeGrid.Cell>
          <DataTreeGrid.Cell column="roomType">
            <template v-if="row.kind === 'leaf'">
              <UITabularTextEditor column="roomType" required aria-label="새 객실 이름" />
              <UITabularEditTrigger :aria-label="`${row.cells.roomType} 이름 편집`" @click="rename(row.id)">
                {{ row.cells.roomType }}
              </UITabularEditTrigger>
            </template>
          </DataTreeGrid.Cell>
          <DataTreeGrid.Cell column="nightlyRate" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ won.format(Number(row.cells.nightlyRate)) }}원</DataTreeGrid.Cell>
        </DataTreeGrid.Body>
      </DataTreeGrid.Root>
    </DataTreeGrid.Provider>
  </div>
</template>

<style scoped>
.rename {
  block-size: 22rem;
}
</style>
