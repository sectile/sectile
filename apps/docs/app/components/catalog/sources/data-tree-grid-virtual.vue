<script lang="ts">
export type InventoryRow =
  | { kind: 'group'; id: string; parentGroupID: null; depth: 0; expanded: boolean; cells: Record<string, string> }
  | { kind: 'leaf'; id: string; parentGroupID: string; depth: 1; cells: Record<string, string> }
</script>

<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { createDataTreeGridComponents, useDataTreeGrid, useTabularVirtual } from '@sectile/opus'
import { useTemplateRef, watch } from 'vue'

// `visibleRows` is every row a person can reach given the open groups: each property, then its rooms while it is open.
const { visibleRows, roomCount, defaultExpansion = [] } = defineProps<{
  visibleRows: (expansion: readonly string[]) => readonly InventoryRow[]
  roomCount: number
  defaultExpansion?: readonly string[]
}>()

const rowCount = defineModel<number>('rowCount', { default: 0 })

const access = (start: number, size: number, total: number | null) => ({
  kind: 'window' as const,
  window: { start, size, total, revision: 0, requestGeneration: 0, pending: null },
})

const tree = useDataTreeGrid({
  limits: { maxRetainedWindowRows: 500 },
  defaultAccessState: access(0, 100, null),
  // Opening a group makes the rows after it move; the window follows the rows the viewport reaches.
  source: request => {
    const all = visibleRows(request.expansion)
    const { start, count } = request.access.kind === 'window' ? request.access : { start: 0, count: 100 }
    return {
      ...request, rows: all.slice(start, start + count), viewRevision: request.requestID,
      matchingLeafCount: { kind: 'known', value: roomCount },
      visibleRowCount: { kind: 'known', value: all.length },
      columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'name' }, { id: 'summary' }], headers: [] },
      removedRowIDs: [],
    }
  },
  defaultExpansion,
})

const DataTreeGrid = createDataTreeGridComponents(tree)

const scrollport = useTemplateRef<HTMLElement>('scrollport')

const virtual = useTabularVirtual({ controller: tree, scrollport, rowExtent: 40, overscan: 6, columns: false })

watch(virtual.rowCount, count => { rowCount.value = count }, { immediate: true })

function jump(ratio: number) {
  const element = scrollport.value
  if (element) element.scrollTop = (element.scrollHeight - element.clientHeight) * ratio
}
</script>

<template>
  <div class="example-surface__bar">
    <strong>숙소와 객실</strong>
    <span class="example-surface__actions">
      <UIButton size="sm" variant="outline" @click="jump(0.5)">가운데로 이동</UIButton>
      <UIButton size="sm" variant="outline" @click="jump(1)">끝으로 이동</UIButton>
    </span>
  </div>
  <div ref="scrollport" class="virtual-scroll" data-opus-tabular-scroll role="region" tabindex="0" aria-label="숙소와 객실 스크롤">
    <DataTreeGrid.Provider>
      <DataTreeGrid.Root aria-label="숙소와 객실" :on-command="virtual.onCommand">
        <DataTreeGrid.Header>
          <DataTreeGrid.HeaderRow>
            <DataTreeGrid.ColumnHeader column="name">숙소와 객실</DataTreeGrid.ColumnHeader>
            <DataTreeGrid.ColumnHeader column="summary">요약</DataTreeGrid.ColumnHeader>
          </DataTreeGrid.HeaderRow>
        </DataTreeGrid.Header>
        <DataTreeGrid.Body :virtual="virtual" v-slot="{ row }">
          <DataTreeGrid.Cell column="name" data-opus-tree-column>
            <DataTreeGrid.RowDisclosure v-if="row.kind === 'group'" :aria-label="`${row.cells['name']} 펼치기 또는 접기`">
              <ChevronRight aria-hidden="true" />
            </DataTreeGrid.RowDisclosure>
            {{ row.cells['name'] }}
          </DataTreeGrid.Cell>
          <DataTreeGrid.Cell column="summary">{{ row.cells['summary'] }}</DataTreeGrid.Cell>
        </DataTreeGrid.Body>
      </DataTreeGrid.Root>
    </DataTreeGrid.Provider>
  </div>
</template>

<style scoped>
.virtual-scroll { block-size: 22rem; overflow-anchor: none; }
.example-surface__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--opus-space-sm) var(--opus-space-md);
  min-block-size: var(--opus-control-height-small);
  padding-inline: var(--opus-space-xs);
  font-size: var(--opus-font-size-body-sm);
}
.example-surface__actions { display: flex; gap: var(--opus-space-xs); }
</style>
