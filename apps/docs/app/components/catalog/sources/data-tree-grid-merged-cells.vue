<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { createDataTreeGridComponents, useDataTreeGrid } from '@sectile/opus'
import { watch } from 'vue'

type Options = NonNullable<Parameters<typeof useDataTreeGrid>[0]>

// `resolve` answers the regions with their rooms in order, so the rooms of one property sit in adjacent rows.
const { resolve, initialView, query } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
}>()

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const tree = useDataTreeGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
  // A room with no rooms left lets its remaining-rooms cell take the booking-rate column as well.
  spanPolicies: { colSpan: { 'sold-out': row => row.cells.availableRooms === 0 ? 2 : 1 } },
})
const DataTreeGrid = createDataTreeGridComponents(tree)

// The grid's load status, for the application to show while a region is on its way or has failed.
const status = defineModel<typeof tree.status.value>('status', { default: 'not-loaded' })
watch(tree.status, value => { status.value = value }, { immediate: true })

const won = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 })
const decimal = new Intl.NumberFormat('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
</script>

<template>
  <div class="regions" data-opus-tabular-scroll role="region" aria-label="숙소별로 합친 객실 스크롤 영역" tabindex="0">
    <DataTreeGrid.Provider>
      <DataTreeGrid.Root aria-label="지역별 객실">
        <DataTreeGrid.Header>
          <DataTreeGrid.HeaderRow>
            <DataTreeGrid.ColumnHeader column="property">지역과 숙소</DataTreeGrid.ColumnHeader>
            <DataTreeGrid.ColumnHeader column="roomType">객실</DataTreeGrid.ColumnHeader>
            <DataTreeGrid.ColumnHeader column="nightlyRate" data-opus-tabular-align="end">1박 요금</DataTreeGrid.ColumnHeader>
            <DataTreeGrid.ColumnHeader column="availableRooms" data-opus-tabular-align="end">잔여 객실</DataTreeGrid.ColumnHeader>
            <DataTreeGrid.ColumnHeader column="occupancy" data-opus-tabular-align="end">예약률</DataTreeGrid.ColumnHeader>
          </DataTreeGrid.HeaderRow>
        </DataTreeGrid.Header>
        <DataTreeGrid.Body v-slot="{ row }">
          <DataTreeGrid.Cell column="property" data-opus-tree-column>
            <DataTreeGrid.RowDisclosure v-if="row.kind === 'group'" :aria-label="`${row.cells.region} 객실 펼치기 또는 접기`">
              <ChevronRight aria-hidden="true" />
            </DataTreeGrid.RowDisclosure>
            {{ row.kind === 'group' ? row.cells.region : row.cells.property }}
          </DataTreeGrid.Cell>
          <DataTreeGrid.Cell column="roomType">{{ row.kind === 'group' ? '' : row.cells.roomType }}</DataTreeGrid.Cell>
          <DataTreeGrid.Cell column="nightlyRate" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ won.format(Number(row.cells.nightlyRate)) }}원</DataTreeGrid.Cell>
          <DataTreeGrid.Cell column="availableRooms" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.kind === 'leaf' && row.cells.availableRooms === 0 ? '만실' : `${row.cells.availableRooms}실` }}</DataTreeGrid.Cell>
          <DataTreeGrid.Cell column="occupancy" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ decimal.format(Number(row.cells.occupancy)) }}%</DataTreeGrid.Cell>
        </DataTreeGrid.Body>
      </DataTreeGrid.Root>
    </DataTreeGrid.Provider>
  </div>
</template>

<style scoped>
.regions {
  block-size: 22rem;
}
</style>
