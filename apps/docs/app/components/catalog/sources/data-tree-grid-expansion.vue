<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { createDataTreeGridComponents, useDataTreeGrid } from '@sectile/opus'

type Options = NonNullable<Parameters<typeof useDataTreeGrid>[0]>

const { resolve, initialView, query } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
}>()

// The application owns which groups are open, so it can open or close them from outside the grid.
const expansion = defineModel<readonly string[]>('expansion', { default: () => [] })

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const tree = useDataTreeGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
  expansion,
  // Controlled: the grid proposes the new list, and the application decides to accept it.
  onExpansionChange(next) { expansion.value = next },
})
const DataTreeGrid = createDataTreeGridComponents(tree)

// The page binds `<UITabularExpandAll :controller="tree" />` in its toolbar.
defineExpose({ tree })

const won = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 })
</script>

<template>
  <div class="expansion" data-opus-tabular-scroll role="region" aria-label="숙소 유형별 객실 스크롤 영역" tabindex="0">
    <DataTreeGrid.Provider>
      <DataTreeGrid.Root aria-label="숙소 유형별 객실">
        <DataTreeGrid.Header>
          <DataTreeGrid.HeaderRow>
            <DataTreeGrid.ColumnHeader column="roomType">숙소 유형, 숙소, 객실</DataTreeGrid.ColumnHeader>
            <DataTreeGrid.ColumnHeader column="nightlyRate" data-opus-tabular-align="end">1박 요금</DataTreeGrid.ColumnHeader>
            <DataTreeGrid.ColumnHeader column="availableRooms" data-opus-tabular-align="end">잔여 객실</DataTreeGrid.ColumnHeader>
          </DataTreeGrid.HeaderRow>
        </DataTreeGrid.Header>
        <DataTreeGrid.Body v-slot="{ row }">
          <DataTreeGrid.Cell column="roomType" data-opus-tree-column>
            <DataTreeGrid.RowDisclosure v-if="row.kind === 'group'" :aria-label="`${row.cells.propertyType ?? row.cells.property} 펼치기 또는 접기`">
              <ChevronRight aria-hidden="true" />
            </DataTreeGrid.RowDisclosure>
            {{ row.kind === 'group' ? row.cells.propertyType ?? row.cells.property : row.cells.roomType }}
          </DataTreeGrid.Cell>
          <DataTreeGrid.Cell column="nightlyRate" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ won.format(Number(row.cells.nightlyRate)) }}원</DataTreeGrid.Cell>
          <DataTreeGrid.Cell column="availableRooms" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.availableRooms }}실</DataTreeGrid.Cell>
        </DataTreeGrid.Body>
      </DataTreeGrid.Root>
    </DataTreeGrid.Provider>
  </div>
</template>

<style scoped>
.expansion {
  block-size: 22rem;
}
</style>
