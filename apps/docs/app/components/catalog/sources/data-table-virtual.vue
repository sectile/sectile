<script lang="ts">
export const total = 100_000

export const number = new Intl.NumberFormat('ko-KR')

export type ScrollPosition = 'start' | 'near-start' | 'end'

export interface CatalogTitle {
  readonly callNumber: string
  readonly title: string
  readonly branch: string
}
</script>

<script setup lang="ts">
import { createDataTableComponents, useDataTable, useTabularVirtual } from '@sectile/opus'
import { useTemplateRef, watch } from 'vue'

// The catalog's titles repeat in the order they are listed; every further copy gets its own copy number.
const { titles, position = 'start' } = defineProps<{
  titles: readonly CatalogTitle[]
  position?: ScrollPosition
}>()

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
      const base = titles[id % titles.length]!
      return {
        kind: 'leaf' as const, id: String(id),
        cells: { callNumber: `${base.callNumber} c.${Math.floor(id / titles.length) + 1}`, title: base.title, branch: base.branch },
      }
    })
    return {
      ...request, rows, viewRevision: request.requestID,
      matchingLeafCount: { kind: 'known', value: total },
      visibleRowCount: { kind: 'known', value: total },
      columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'callNumber', size: 200 }, { id: 'title', grow: 1, minSize: 200 }, { id: 'branch', size: 160 }], headers: [] },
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

const ratios: Readonly<Record<ScrollPosition, number>> = { 'start': 0, 'near-start': 0.15, 'end': 1 }

watch(() => position, next => {
  const element = scrollport.value
  if (element) element.scrollTop = (element.scrollHeight - element.clientHeight) * ratios[next]
})
</script>

<template>
  <div ref="scrollport" class="records-scroll" data-opus-tabular-scroll role="region" tabindex="0" aria-label="소장 자료 스크롤">
    <DataTable.Provider>
      <DataTable.Root aria-label="가상화된 소장 자료" :style="{ '--opus-tabular-cell-height': rowHeight + 'px' }">
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="callNumber">청구기호</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="title">도서명</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="branch">소장 도서관</DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body :virtual="virtual" v-slot="{ row }">
          <DataTable.Cell column="callNumber" data-opus-tabular-numeric>{{ row.cells.callNumber }}</DataTable.Cell>
          <DataTable.Cell column="title">{{ row.cells.title }}</DataTable.Cell>
          <DataTable.Cell column="branch">{{ row.cells.branch }}</DataTable.Cell>
        </DataTable.Body>
      </DataTable.Root>
    </DataTable.Provider>
  </div>
</template>

<style scoped>
.records-scroll { block-size: 20rem; overflow-anchor: none; }
.records-scroll table { table-layout: fixed; }
</style>
