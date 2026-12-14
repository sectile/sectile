<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { createDataTreeGridComponents, useDataTreeGrid } from '@sectile/opus'
import { watchEffect } from 'vue'

type Options = NonNullable<Parameters<typeof useDataTreeGrid>[0]>

const { resolve, initialView, query, defaultExpansion = [] } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
  defaultExpansion?: readonly string[]
}>()

// Where the cursor is and how many groups are open, for the application to show.
type Where = { row: string | null; columnID: string | null; open: number }
const where = defineModel<Where>('where', { default: () => ({ row: null, columnID: null, open: 0 }) })

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const tree = useDataTreeGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
  defaultExpansion,
})
const DataTreeGrid = createDataTreeGridComponents(tree)

watchEffect(() => {
  const { cursor, tabular } = tree.snapshot.value
  const current = cursor.current
  const view = tree.acceptedViewState.value
  const row = current && view.kind !== 'none' ? view.view.rows.find(candidate => candidate.id === current.rowID) : undefined
  const grouped = tabular.state.query.groups
  where.value = {
    row: !row ? null : row.kind === 'group' ? String(row.cells[grouped[row.depth]?.columnID ?? 'region']) : `${row.cells.property} ${row.cells.roomType}`,
    columnID: current && 'columnID' in current ? current.columnID : null,
    open: tabular.state.expansion.length,
  }
})

const won = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 })
</script>

<template>
  <div class="keys" data-opus-tabular-scroll role="region" aria-label="숙소 재고 스크롤 영역" tabindex="0">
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
    </DataTreeGrid.Provider>
  </div>
</template>

<style scoped>
.keys {
  block-size: 20rem;
}
</style>
