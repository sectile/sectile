<script setup lang="ts">
import { ref } from 'vue'
import { AsyncContent, Pagination, usePagedSource } from '@sectile/opus'
import { DataGrid, DataTable, createRemoteTableData, createTableData, type RemoteTableRequest } from '@sectile/opus/tabular'

interface Order { readonly number: string, readonly total: number }
const orders: readonly { readonly id: string, readonly cells: Order }[] = []
const columns = [{ id: 'number', label: 'Number' }, { id: 'total', label: 'Total', type: 'number' }] as const

const local = createTableData({ columns, rows: orders })
const remote = createRemoteTableData<Order>({ columns, source: { read: async ({ access }, { signal }) => {
  signal.throwIfAborted()
  return access.cursor === null ? { rows: orders, nextCursor: null } : { rows: orders, total: 1 }
} } })
const asked = (request: RemoteTableRequest): string | null => request.access.cursor
// @ts-expect-error Column IDs are checked against the cells.
createRemoteTableData<Order>({ columns: [{ id: 'amount', label: 'Amount' }], source: { read: () => ({ rows: orders, total: 1 }) } })
// An answer that tells nothing about the rest is the whole list.
createRemoteTableData<Order>({ columns, source: { read: () => ({ rows: orders }) } })

const status = ref('open')
// The query names what an inline source is asked for, and the items what the content shows.
const { content, pagination } = usePagedSource({
  read: ({ query, page }) => ({ items: [{ number: query.toUpperCase(), total: page }], hasNextPage: false }),
}, { query: status })
const one = { read: async (number: string): Promise<Order | null> => ({ number, total: 1 }) }
</script>

<template>
  <!-- One value for a table and a grid, whether the rows are here or on a server. -->
  <DataTable v-for="data in [local, remote]" :key="asked.name" label="Orders" :data :page-size="20" @source-error="error => error" />
  <DataGrid label="Orders" :data="remote" :page-size="20">
    <template #cell="{ columnID, row }">{{ columnID satisfies 'number' | 'total' }} {{ row.cells.number.length }}</template>
  </DataGrid>
  <!-- @vue-expect-error The rows alone do not say how they are read. -->
  <DataTable label="Orders" :data="{ columns, rows: orders }" />

  <AsyncContent :state="content">
    <template #default="{ data }">{{ data.map(order => order.number.length) }}</template>
  </AsyncContent>
  <Pagination v-bind="pagination" />
  <AsyncContent :source="one" :query="status" :empty="order => order === null">
    <template #default="{ data, busy }">{{ data.total.toFixed() }} {{ busy satisfies boolean }}</template>
    <template #error="{ retryable, retry }"><button v-if="retryable" @click="retry()">Again</button></template>
  </AsyncContent>
  <!-- @vue-expect-error The source is asked for what it takes. -->
  <AsyncContent :source="one" :query="1" />
</template>
