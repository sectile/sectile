<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { createDataTreeGridComponents, useDataTreeGrid } from '@sectile/opus'
import { watch } from 'vue'

type Options = NonNullable<Parameters<typeof useDataTreeGrid>[0]>

const { resolve, initialView, query, rate = 'average' } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
  /** How the group rows summarize the nightly rate of their rooms. */
  rate?: 'min' | 'average' | 'max'
}>()

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const tree = useDataTreeGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
})
const DataTreeGrid = createDataTreeGridComponents(tree)

// Changing the policy of one aggregate asks the source for the same groups with the new summary.
watch(() => rate, policy => {
  tree.dispatch({
    type: 'set-aggregates',
    aggregates: (query?.aggregates ?? []).map(aggregate => aggregate.columnID === 'nightlyRate' ? { ...aggregate, policy } : aggregate),
  })
})

const won = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 })
const decimal = new Intl.NumberFormat('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
</script>

<template>
  <div class="summary" data-opus-tabular-scroll role="region" aria-label="지역별 요약 스크롤 영역" tabindex="0">
    <DataTreeGrid.Provider>
      <DataTreeGrid.Root aria-label="지역별 객실 요약">
        <DataTreeGrid.Header>
          <DataTreeGrid.HeaderRow>
            <DataTreeGrid.ColumnHeader column="roomType">지역과 객실</DataTreeGrid.ColumnHeader>
            <DataTreeGrid.ColumnHeader column="nightlyRate" data-opus-tabular-align="end">1박 요금</DataTreeGrid.ColumnHeader>
            <DataTreeGrid.ColumnHeader column="availableRooms" data-opus-tabular-align="end">잔여 객실</DataTreeGrid.ColumnHeader>
            <DataTreeGrid.ColumnHeader column="occupancy" data-opus-tabular-align="end">예약률</DataTreeGrid.ColumnHeader>
            <DataTreeGrid.ColumnHeader column="rating" data-opus-tabular-align="end">평점</DataTreeGrid.ColumnHeader>
          </DataTreeGrid.HeaderRow>
        </DataTreeGrid.Header>
        <DataTreeGrid.Body v-slot="{ row }">
          <DataTreeGrid.Cell column="roomType" data-opus-tree-column>
            <DataTreeGrid.RowDisclosure v-if="row.kind === 'group'" :aria-label="`${row.cells.region} 객실 펼치기 또는 접기`">
              <ChevronRight aria-hidden="true" />
            </DataTreeGrid.RowDisclosure>
            {{ row.kind === 'group' ? row.cells.region : `${row.cells.property} ${row.cells.roomType}` }}
          </DataTreeGrid.Cell>
          <DataTreeGrid.Cell column="nightlyRate" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ won.format(Number(row.cells.nightlyRate)) }}원</DataTreeGrid.Cell>
          <DataTreeGrid.Cell column="availableRooms" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.availableRooms }}실</DataTreeGrid.Cell>
          <DataTreeGrid.Cell column="occupancy" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ decimal.format(Number(row.cells.occupancy)) }}%</DataTreeGrid.Cell>
          <DataTreeGrid.Cell column="rating" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ decimal.format(Number(row.cells.rating)) }}</DataTreeGrid.Cell>
        </DataTreeGrid.Body>
      </DataTreeGrid.Root>
    </DataTreeGrid.Provider>
  </div>
</template>

<style scoped>
.summary {
  block-size: 22rem;
}
</style>
