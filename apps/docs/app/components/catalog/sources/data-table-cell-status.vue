<script lang="ts">
export type ReadLatency = (serviceID: string) => Promise<number>
</script>

<script setup lang="ts">
import { createDataTableComponents, createTabularSource, useDataTable } from '@sectile/opus'
import { onMounted, reactive } from 'vue'

const services = [
  { id: 'docs', name: '문서' },
  { id: 'search', name: '검색' },
  { id: 'billing', name: '결제' },
]

const { readLatency } = defineProps<{ readLatency: ReadLatency }>()

const measured = defineModel<number>('measured', { default: 0 })

const latencies = reactive<Record<string, number>>({})

const table = useDataTable({
  source: createTabularSource({
    columns: [{ id: 'name' }, { id: 'latency' }],
    source: {
      async read() {
        return { rows: services.map(({ id, name }) => ({ kind: 'leaf' as const, id, cells: { name, latency: '' } })) }
      },
    },
  }),
  // The cell asks to be loaded again; the host decides how.
  onCellReload: ({ cell }) => { void measure(cell.rowID) },
})

async function measure(serviceID: string) {
  const cell = { rowID: serviceID, columnID: 'latency' }
  table.dispatch({ type: 'set-cell-status', cell, status: 'loading' })
  try {
    latencies[serviceID] = await readLatency(serviceID)
    table.dispatch({ type: 'clear-cell-status', cell })
  } catch (error) {
    table.dispatch({ type: 'set-cell-status', cell, status: 'error', error })
  }
  measured.value = Object.keys(latencies).length
}

onMounted(() => { services.forEach(({ id }) => { void measure(id) }) })

const Table = createDataTableComponents(table)
</script>

<template>
  <Table.Provider>
    <Table.Root aria-label="서비스 응답 시간">
      <Table.Header>
        <Table.HeaderRow>
          <Table.ColumnHeader column="name">서비스</Table.ColumnHeader>
          <Table.ColumnHeader column="latency">응답 시간</Table.ColumnHeader>
        </Table.HeaderRow>
      </Table.Header>
      <Table.Body v-slot="{ row }">
        <Table.Cell column="name">{{ row.cells.name }}</Table.Cell>
        <Table.Cell v-slot="{ cellState, errorID, reload }" column="latency">
          <template v-if="cellState === 'loading'">측정 중…</template>
          <template v-else-if="cellState === 'error'">
            <span :id="errorID">측정하지 못했습니다.</span>
            <UIButton size="sm" variant="soft" @click="reload">다시 측정</UIButton>
          </template>
          <template v-else>{{ latencies[row.id] }} ms</template>
        </Table.Cell>
      </Table.Body>
    </Table.Root>
  </Table.Provider>
</template>
