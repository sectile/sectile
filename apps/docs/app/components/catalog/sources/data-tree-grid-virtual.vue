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

// The declared row extent and the height the cells render share one value, so a row is as tall as the virtual list expects before it is measured.
const rowHeight = 48

const virtual = useTabularVirtual({ controller: tree, scrollport, rowExtent: rowHeight, overscan: 6, columns: false })

watch(virtual.rowCount, count => { rowCount.value = count }, { immediate: true })

// The scroll position as a percentage of the list, shared with the slider that moves it.
const position = defineModel<number>('position', { default: 0 })

function scrollTarget(element: HTMLElement) {
  return (element.scrollHeight - element.clientHeight) * position.value / 100
}

// A scroll that moves the slider must not move the scroll again: the slider holds whole percents, which are
// far apart in a list this long, so writing the rounded position back would pull the list away from the cursor.
let following = false

watch(position, () => {
  if (following) { following = false; return }
  const element = scrollport.value
  if (element && Math.abs(element.scrollTop - scrollTarget(element)) > 2) element.scrollTop = scrollTarget(element)
})

function follow(event: Event) {
  const element = event.currentTarget as HTMLElement
  const range = element.scrollHeight - element.clientHeight
  if (range <= 0 || Math.abs(element.scrollTop - scrollTarget(element)) <= 2) return
  const next = Math.round(element.scrollTop / range * 100)
  if (next === position.value) return
  following = true
  position.value = next
}
</script>

<template>
  <div ref="scrollport" class="virtual-scroll" data-opus-tabular-scroll role="region" tabindex="0" aria-label="숙소와 객실 스크롤" @scroll.passive="follow">
    <DataTreeGrid.Provider>
      <DataTreeGrid.Root aria-label="숙소와 객실" :on-command="virtual.onCommand" :style="{ '--opus-tabular-cell-height': rowHeight + 'px' }">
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
</style>
