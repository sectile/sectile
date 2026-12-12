<script lang="ts">
export type ReadLatency = (libraryID: string) => Promise<number>
</script>

<script setup lang="ts">
import { createDataTableComponents, createTabularSource, useDataTable } from '@sectile/opus'
import { onMounted, reactive } from 'vue'

const libraries = [
  { id: 'central', name: '중앙도서관' },
  { id: 'baekdong', name: '동백분관' },
  { id: 'hanbit', name: '한빛분관' },
]

const { readLatency } = defineProps<{ readLatency: ReadLatency }>()

const measured = defineModel<number>('measured', { default: 0 })

const latencies = reactive<Record<string, number>>({})

const table = useDataTable({
  source: createTabularSource({
    columns: [{ id: 'name' }, { id: 'latency' }],
    source: {
      async read() {
        return { rows: libraries.map(({ id, name }) => ({ kind: 'leaf' as const, id, cells: { name, latency: '' } })) }
      },
    },
  }),
  // The cell asks to be loaded again; the host decides how.
  onCellReload: ({ cell }) => { void measure(cell.rowID) },
})

async function measure(libraryID: string) {
  const cell = { rowID: libraryID, columnID: 'latency' }
  table.dispatch({ type: 'set-cell-status', cell, status: 'loading' })
  try {
    latencies[libraryID] = await readLatency(libraryID)
    table.dispatch({ type: 'clear-cell-status', cell })
  } catch (error) {
    table.dispatch({ type: 'set-cell-status', cell, status: 'error', error })
  }
  measured.value = Object.keys(latencies).length
}

onMounted(() => { libraries.forEach(({ id }) => { void measure(id) }) })

const DataTable = createDataTableComponents(table)
</script>

<template>
  <DataTable.Provider>
    <DataTable.Root aria-label="도서관별 대출 가능 권수">
      <DataTable.Header>
        <DataTable.HeaderRow>
          <DataTable.ColumnHeader column="name">도서관</DataTable.ColumnHeader>
          <DataTable.ColumnHeader column="latency">대출 가능 권수</DataTable.ColumnHeader>
        </DataTable.HeaderRow>
      </DataTable.Header>
      <DataTable.Body v-slot="{ row }">
        <DataTable.Cell column="name">{{ row.cells.name }}</DataTable.Cell>
        <DataTable.Cell v-slot="{ cellState, errorID, reload }" column="latency">
          <template v-if="cellState === 'loading'">집계 중…</template>
          <template v-else-if="cellState === 'error'">
            <span :id="errorID">집계하지 못했습니다.</span>
            <UIButton size="sm" variant="soft" @click="reload">다시 집계</UIButton>
          </template>
          <template v-else>{{ latencies[row.id] }}권</template>
        </DataTable.Cell>
      </DataTable.Body>
    </DataTable.Root>
  </DataTable.Provider>
</template>
