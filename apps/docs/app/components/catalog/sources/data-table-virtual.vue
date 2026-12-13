<script lang="ts">
export const total = 100_000

export const number = new Intl.NumberFormat('ko-KR')

export type ScrollPosition = 'start' | 'near-start' | 'end'
</script>

<script setup lang="ts">
import { createDataTableComponents, useDataTable, useTabularVirtual } from '@sectile/opus'
import { useTemplateRef, watch } from 'vue'

type Options = NonNullable<Parameters<typeof useDataTable>[0]>

// `source` answers the block of rows a window asks for. A block that has not arrived is shown as placeholder rows.
const { source, position = 'start' } = defineProps<{
  source: Options['source']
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
  source,
})

const DataTable = createDataTableComponents(table)

// The application shows the table's load status next to the rendered rows.
const status = defineModel<typeof table.status.value>('status', { default: 'not-loaded' })

watch(table.status, value => { status.value = value }, { immediate: true })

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
