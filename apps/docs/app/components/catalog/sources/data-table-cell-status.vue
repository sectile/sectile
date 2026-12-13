<script lang="ts">
export type ReadAvailable = (libraryID: string) => Promise<number>
</script>

<script setup lang="ts">
import { createDataTableComponents, createTabularSource, useDataTable } from '@sectile/opus'
import { onMounted, reactive } from 'vue'

const libraries = [
  { id: 'central', name: '중앙도서관' },
  { id: 'dongbaek', name: '동백분관' },
  { id: 'hanbit', name: '한빛분관' },
  { id: 'soopsol', name: '솔숲어린이도서관' },
  { id: 'mulbit', name: '물빛분관' },
  { id: 'saemal', name: '새말분관' },
]

const { readAvailable } = defineProps<{ readAvailable: ReadAvailable }>()

const measured = defineModel<number>('measured', { default: 0 })

// How many cells show their failure and wait for a retry.
const failed = defineModel<number>('failed', { default: 0 })

const availableCounts = reactive<Record<string, number>>({})

const failedIDs = new Set<string>()

// A cell that failed once keeps its retry button while it loads again, so the button that was pressed keeps focus.
const everFailed = reactive(new Set<string>())

const table = useDataTable({
  source: createTabularSource({
    columns: [{ id: 'name' }, { id: 'available' }],
    source: {
      async read() {
        return { rows: libraries.map(({ id, name }) => ({ kind: 'leaf' as const, id, cells: { name, available: '' } })) }
      },
    },
  }),
  // The cell asks to be loaded again; the host decides how.
  onCellReload: ({ cell }) => { void measure(cell.rowID) },
})

async function measure(libraryID: string) {
  const cell = { rowID: libraryID, columnID: 'available' }
  // A cell that loads again is no longer a failed one.
  failedIDs.delete(libraryID)
  failed.value = failedIDs.size
  table.dispatch({ type: 'set-cell-status', cell, status: 'loading' })
  try {
    availableCounts[libraryID] = await readAvailable(libraryID)
    table.dispatch({ type: 'clear-cell-status', cell })
  } catch (error) {
    failedIDs.add(libraryID)
    everFailed.add(libraryID)
    table.dispatch({ type: 'set-cell-status', cell, status: 'error', error })
  }
  measured.value = Object.keys(availableCounts).length
  failed.value = failedIDs.size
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
          <DataTable.ColumnHeader column="available" data-opus-tabular-align="end">대출 가능 권수</DataTable.ColumnHeader>
        </DataTable.HeaderRow>
      </DataTable.Header>
      <DataTable.Body v-slot="{ row }">
        <DataTable.Cell column="name">{{ row.cells.name }}</DataTable.Cell>
        <DataTable.Cell v-slot="{ cellState, errorID, reload }" column="available" data-opus-tabular-align="end" data-opus-tabular-numeric>
          <template v-if="cellState === 'loading' && !everFailed.has(row.id)">집계 중…</template>
          <template v-else-if="cellState === 'loading' || cellState === 'error'">
            <span v-if="cellState === 'error'" :id="errorID">집계하지 못했습니다.</span>
            <span v-else>집계 중…</span>
            <UIButton size="sm" variant="soft" :loading="cellState === 'loading'" @click="reload">다시 집계</UIButton>
          </template>
          <template v-else>{{ availableCounts[row.id] }}권</template>
        </DataTable.Cell>
      </DataTable.Body>
    </DataTable.Root>
  </DataTable.Provider>
</template>
