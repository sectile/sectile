<script lang="ts">
export const total = 100_000

export const number = new Intl.NumberFormat('ko-KR')
</script>

<script setup lang="ts">
import { createDataTableComponents, useDataTable, useTabularVirtual } from '@sectile/opus'
import { useTemplateRef, watch } from 'vue'

const access = (start: number, size: number) => ({
  kind: 'window' as const,
  window: { start, size, total, revision: 0, requestGeneration: 0, pending: null },
})

const table = useDataTable({
  // Whole aligned blocks around the viewport stay loaded; the limit keeps a long scroll from keeping them all.
  limits: { maxRetainedWindowRows: 500 },
  defaultAccessState: access(0, 100),
  source: request => {
    const { start, count } = request.access.kind === 'window' ? request.access : { start: 0, count: 100 }
    const rows = Array.from({ length: Math.max(0, Math.min(count, total - start)) }, (_, index) => {
      const id = start + index
      return {
        kind: 'leaf' as const, id: String(id),
        cells: { name: `소장 자료 ${number.format(id + 1)}`, destination: ['중앙도서관', '동백분관', '한빛분관'][id % 3]! },
      }
    })
    return {
      ...request, rows, viewRevision: request.requestID,
      matchingLeafCount: { kind: 'known', value: total },
      visibleRowCount: { kind: 'known', value: total },
      columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'name' }, { id: 'destination' }], headers: [] },
      removedRowIDs: [],
    }
  },
})

const DataTable = createDataTableComponents(table)

const scrollport = useTemplateRef<HTMLElement>('scrollport')

const rowHeight = 48

const virtual = useTabularVirtual({ controller: table, scrollport, rowExtent: rowHeight, overscan: 4 })

const rowCount = defineModel<number>('rowCount', { default: 0 })

watch(virtual.rowCount, count => { rowCount.value = count }, { immediate: true })

function jump(ratio: number) {
  const element = scrollport.value
  if (element) element.scrollTop = (element.scrollHeight - element.clientHeight) * ratio
}
</script>

<template>
  <div class="example-surface__bar">
    <strong>소장 자료</strong>
    <span class="example-surface__actions">
      <UIButton size="sm" variant="outline" @click="jump(0.15)">15,000번째 자료 근처로 이동</UIButton>
      <UIButton size="sm" variant="outline" @click="jump(1)">끝으로 이동</UIButton>
    </span>
  </div>
  <div ref="scrollport" class="records-scroll" data-opus-tabular-scroll role="region" tabindex="0" aria-label="소장 자료 스크롤">
    <DataTable.Provider>
      <DataTable.Root aria-label="가상화된 소장 자료" :style="{ '--opus-tabular-cell-height': rowHeight + 'px' }">
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="name">자료</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="destination">소장 도서관</DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body :virtual="virtual" v-slot="{ row }">
          <DataTable.Cell column="name">{{ row.cells.name }}</DataTable.Cell>
          <DataTable.Cell column="destination">{{ row.cells.destination }}</DataTable.Cell>
        </DataTable.Body>
      </DataTable.Root>
    </DataTable.Provider>
  </div>
</template>

<style scoped>
.records-scroll { block-size: 20rem; overflow-anchor: none; }
.records-scroll table { table-layout: fixed; }
</style>

<style scoped>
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
