<script setup lang="ts">
import { createDataTreeGridComponents, useDataTreeGrid } from '@sectile/opus'

const labels = { service: '서비스', team: '담당 팀', alerts: '알림' } as const

const orders = { kind: 'leaf', id: 'orders', cells: { service: '주문 API', team: '서버 팀', alerts: '2' } } as const
const storefront = { kind: 'leaf', id: 'storefront', cells: { service: '쇼핑몰', team: '서비스 팀', alerts: '0' } } as const

const tree = useDataTreeGrid({
  source: (request) => {
    const open = request.expansion.includes('platform')
    const platform = { kind: 'group', id: 'platform', parentGroupID: null, depth: 0, expanded: open, cells: { service: '플랫폼', team: '2개 서비스', alerts: '2' } } as const
    const rows = [platform, ...(open ? [orders, storefront] : [])]
    return {
      ...request,
      rows,
      viewRevision: request.requestID,
      matchingLeafCount: { kind: 'known', value: 2 },
      visibleRowCount: { kind: 'known', value: rows.length },
      columnSchema: {
        revision: request.columnSchemaRevision,
        columns: [
          { id: 'service', size: 200, minSize: 120, initialPin: 'start' as const },
          { id: 'team', grow: 1, minSize: 140 },
          { id: 'alerts', size: 96 },
        ],
        headers: [],
      },
      removedRowIDs: [],
    }
  },
})
const DataTreeGrid = createDataTreeGridComponents(tree)
</script>

<template>
  <DataTreeGrid.Provider>
    <DataTreeGrid.Root aria-label="서비스 열 구성" v-slot="{ columns }">
      <DataTreeGrid.Header>
        <DataTreeGrid.HeaderRow>
          <DataTreeGrid.ColumnHeader v-for="id in columns" :key="id" :column="id" reorderable>
            {{ labels[id] }}
            <DataTreeGrid.ColumnResizeHandle v-if="id === 'service'" :column="id" aria-label="서비스 열 너비 조절" />
          </DataTreeGrid.ColumnHeader>
        </DataTreeGrid.HeaderRow>
      </DataTreeGrid.Header>
      <DataTreeGrid.Body v-slot="{ row }">
        <DataTreeGrid.Cell v-for="id in columns" :key="id" :column="id">
          <DataTreeGrid.RowDisclosure v-if="id === 'service' && row.kind === 'group'" :aria-label="`${row.cells.service} 펼치기 또는 접기`" />
          {{ row.cells[id] }}
        </DataTreeGrid.Cell>
      </DataTreeGrid.Body>
    </DataTreeGrid.Root>
  </DataTreeGrid.Provider>
</template>
