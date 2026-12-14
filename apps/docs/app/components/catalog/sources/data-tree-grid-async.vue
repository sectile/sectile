<script lang="ts">
export type TreeStatus = ReturnType<typeof import('@sectile/opus').useDataTreeGrid>['status']['value']

export const statusLabels: Readonly<Record<TreeStatus, string>> = {
  'not-loaded': '아직 요청 전',
  'loading-initial': '처음 불러오는 중',
  'refetching': '하위 행을 불러오는 중',
  'ready': '표시 중',
  'stale': '취소됨, 이전 행 유지',
  'empty-no-data': '데이터 없음',
  'empty-no-matches': '일치하는 행 없음',
  'error-initial': '처음 불러오기 실패',
  'error-refetch': '하위 행을 불러오지 못함, 이전 행 유지',
}
</script>

<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { createDataTreeGridComponents, useDataTreeGrid } from '@sectile/opus'
import { watch } from 'vue'

type Options = NonNullable<Parameters<typeof useDataTreeGrid>[0]>

const { resolve, initialView, query } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
}>()

const status = defineModel<TreeStatus>('status', { default: 'not-loaded' })

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const tree = useDataTreeGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
  // A request that takes longer than this fails with a retryable timeout.
  timeoutMs: 8000,
})
const DataTreeGrid = createDataTreeGridComponents(tree)

watch(tree.status, value => { status.value = value }, { immediate: true })

const won = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 })
</script>

<template>
  <div class="regions" data-opus-tabular-scroll role="region" aria-label="지역별 숙소 스크롤 영역" tabindex="0">
    <DataTreeGrid.Provider>
      <DataTreeGrid.Root aria-label="지역별 숙소">
        <DataTreeGrid.Header>
          <DataTreeGrid.HeaderRow>
            <DataTreeGrid.ColumnHeader column="roomType">지역과 객실</DataTreeGrid.ColumnHeader>
            <DataTreeGrid.ColumnHeader column="nightlyRate" data-opus-tabular-align="end">1박 요금</DataTreeGrid.ColumnHeader>
            <DataTreeGrid.ColumnHeader column="availableRooms" data-opus-tabular-align="end">잔여 객실</DataTreeGrid.ColumnHeader>
          </DataTreeGrid.HeaderRow>
        </DataTreeGrid.Header>
        <DataTreeGrid.Body v-slot="{ row, groupStatus }">
          <DataTreeGrid.Cell column="roomType" data-opus-tree-column>
            <DataTreeGrid.RowDisclosure v-if="row.kind === 'group'" :aria-label="`${row.cells.region} 펼치기 또는 접기`">
              <ChevronRight aria-hidden="true" />
            </DataTreeGrid.RowDisclosure>
            {{ row.kind === 'group' ? row.cells.region : `${row.cells.property} ${row.cells.roomType}` }}
            <UIBadge v-if="groupStatus === 'loading'" tone="accent" role="status">불러오는 중</UIBadge>
            <!-- The body's notice row announces a failure and owns the retry, so the group only marks itself. -->
            <UIBadge v-else-if="groupStatus === 'error'" tone="danger">불러오지 못함</UIBadge>
          </DataTreeGrid.Cell>
          <DataTreeGrid.Cell column="nightlyRate" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ won.format(Number(row.cells.nightlyRate)) }}원</DataTreeGrid.Cell>
          <DataTreeGrid.Cell column="availableRooms" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.availableRooms }}실</DataTreeGrid.Cell>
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
