<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { createDataTreeGridComponents, useDataTreeGrid, useDataTreeGridContext } from '@sectile/opus'
import { defineComponent, h } from 'vue'

type Options = NonNullable<Parameters<typeof useDataTreeGrid>[0]>

const { resolve, initialView, query, defaultExpansion = [] } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
  defaultExpansion?: readonly string[]
}>()

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const tree = useDataTreeGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
  defaultExpansion,
})
const DataTreeGrid = createDataTreeGridComponents(tree)

// Reads the cursor and the open groups from the grid's context, outside the grid itself.
const Where = defineComponent({
  setup() {
    const { snapshot } = useDataTreeGridContext()
    return () => {
      const cursor = snapshot.value.cursor.current
      const open = snapshot.value.tabular.state.expansion.length
      const where = cursor === null ? '현재 셀 없음' : `현재 행 ${cursor.rowID}${'columnID' in cursor ? `, ${cursor.columnID} 열` : ''}`
      return h('p', { 'aria-live': 'polite' }, `${where}, 펼친 그룹 ${open}개`)
    }
  },
})

const won = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 })
</script>

<template>
  <div class="keys" role="region" aria-label="숙소 재고 스크롤 영역" tabindex="0">
    <DataTreeGrid.Provider>
      <DataTreeGrid.Root aria-label="지역별 숙소와 객실">
        <DataTreeGrid.Header>
          <DataTreeGrid.HeaderRow>
            <DataTreeGrid.ColumnHeader column="roomType">지역, 숙소, 객실</DataTreeGrid.ColumnHeader>
            <DataTreeGrid.ColumnHeader column="nightlyRate" data-opus-tabular-align="end">1박 요금</DataTreeGrid.ColumnHeader>
            <DataTreeGrid.ColumnHeader column="availableRooms" data-opus-tabular-align="end">잔여 객실</DataTreeGrid.ColumnHeader>
          </DataTreeGrid.HeaderRow>
        </DataTreeGrid.Header>
        <DataTreeGrid.Body v-slot="{ row }">
          <DataTreeGrid.Cell column="roomType" data-opus-tree-column>
            <DataTreeGrid.RowDisclosure v-if="row.kind === 'group'" :aria-label="`${row.cells.region ?? row.cells.property} 펼치기 또는 접기`">
              <ChevronRight aria-hidden="true" />
            </DataTreeGrid.RowDisclosure>
            {{ row.kind === 'group' ? row.cells.region ?? row.cells.property : row.cells.roomType }}
          </DataTreeGrid.Cell>
          <DataTreeGrid.Cell column="nightlyRate" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ won.format(Number(row.cells.nightlyRate)) }}원</DataTreeGrid.Cell>
          <DataTreeGrid.Cell column="availableRooms" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.availableRooms }}실</DataTreeGrid.Cell>
        </DataTreeGrid.Body>
      </DataTreeGrid.Root>
      <Where />
    </DataTreeGrid.Provider>
  </div>
  <dl class="key-map">
    <div><dt><kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd></dt><dd>셀 이동</dd></div>
    <div><dt><kbd>Alt</kbd> + <kbd>→</kbd></dt><dd>그룹 펼치기</dd></div>
    <div><dt><kbd>Alt</kbd> + <kbd>←</kbd></dt><dd>그룹 접기</dd></div>
    <div><dt><kbd>Enter</kbd></dt><dd>그룹 펼침 전환</dd></div>
    <div><dt><kbd>Home</kbd> <kbd>End</kbd></dt><dd>행의 처음과 끝</dd></div>
    <div><dt><kbd>Ctrl</kbd> + <kbd>Home</kbd> <kbd>End</kbd></dt><dd>첫 셀과 마지막 셀</dd></div>
    <div><dt><kbd>PageUp</kbd> <kbd>PageDown</kbd></dt><dd>한 화면만큼 이동</dd></div>
  </dl>
</template>

<style scoped>
.keys {
  max-block-size: 20rem;
  overflow: auto;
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
