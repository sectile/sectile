<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { createDataTreeGridComponents, useDataTreeGrid } from '@sectile/opus'

type Options = NonNullable<Parameters<typeof useDataTreeGrid>[0]>

// The resolver answers each request with the rows of the open groups. `query` groups the rooms by region, then by
// property, and asks each group row for its lowest rate, its free rooms and its average rating.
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

const won = new Intl.NumberFormat('ko-KR')
const stars = new Intl.NumberFormat('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
</script>

<template>
  <div class="inventory" data-opus-tabular-scroll role="region" aria-label="숙소 재고 스크롤 영역" tabindex="0">
    <DataTreeGrid.Provider v-slot="{ query: current }">
      <DataTreeGrid.Root aria-label="지역별 숙소와 객실">
        <DataTreeGrid.Header>
          <DataTreeGrid.HeaderRow>
            <DataTreeGrid.ColumnHeader column="roomType">지역, 숙소, 객실</DataTreeGrid.ColumnHeader>
            <DataTreeGrid.ColumnHeader column="nightlyRate" data-opus-tabular-align="end">1박 요금</DataTreeGrid.ColumnHeader>
            <DataTreeGrid.ColumnHeader column="availableRooms" data-opus-tabular-align="end">잔여 객실</DataTreeGrid.ColumnHeader>
            <DataTreeGrid.ColumnHeader column="rating" data-opus-tabular-align="end">평점</DataTreeGrid.ColumnHeader>
          </DataTreeGrid.HeaderRow>
        </DataTreeGrid.Header>
        <DataTreeGrid.Body v-slot="{ row }">
          <DataTreeGrid.Cell column="roomType" data-opus-tree-column>
            <DataTreeGrid.RowDisclosure v-if="row.kind === 'group'" :aria-label="`${row.cells[current.groups[row.depth]!.columnID]} 펼치기 또는 접기`">
              <ChevronRight aria-hidden="true" />
            </DataTreeGrid.RowDisclosure>
            {{ row.kind === 'group' ? row.cells[current.groups[row.depth]!.columnID] : row.cells.roomType }}
          </DataTreeGrid.Cell>
          <DataTreeGrid.Cell column="nightlyRate" data-opus-tabular-align="end" data-opus-tabular-numeric>
            {{ won.format(Number(row.cells.nightlyRate)) }}원{{ row.kind === 'group' ? '부터' : '' }}
          </DataTreeGrid.Cell>
          <DataTreeGrid.Cell column="availableRooms" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.availableRooms }}실</DataTreeGrid.Cell>
          <DataTreeGrid.Cell column="rating" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ stars.format(Number(row.cells.rating)) }}</DataTreeGrid.Cell>
        </DataTreeGrid.Body>
      </DataTreeGrid.Root>
    </DataTreeGrid.Provider>
  </div>
</template>

<style scoped>
.inventory {
  block-size: 22rem;
}
</style>
