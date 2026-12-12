<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'
import { onMounted, watch } from 'vue'

const { running = true, updateRequest = 0 } = defineProps<{
  running?: boolean
  updateRequest?: number
}>()

let rows = ['새벽의 도서관', '골목길 지도 읽기', '바다를 건너는 새', '느리게 걷는 계절', '달빛 아래의 수학'].map((service, index) => ({
  id: service, kind: 'leaf' as const, cells: { service, calls: 220 - index * 12 },
}))

const updateCount = defineModel<number>('updateCount', { default: 0 })

const table = useDataTable({
  source: request => ({
    ...request, rows, viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: rows.length },
    visibleRowCount: { kind: 'known', value: rows.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'service' }, { id: 'calls' }], headers: [] },
    removedRowIDs: [],
  }),
})

const Table = createDataTableComponents(table)

function update() {
  updateCount.value++
  rows = rows.map(row => ({
    ...row, cells: { ...row.cells, calls: row.cells.calls + ((row.id.length * 13 + updateCount.value * 31 + row.id.charCodeAt(0)) % 83) },
  })).sort((a, b) => b.cells.calls - a.cells.calls)
  table.reload()
}

onMounted(() => {
  watch(() => running, (active, _, onCleanup) => {
    if (!active) return
    const timer = setInterval(update, 1400)
    onCleanup(() => clearInterval(timer))
  }, { immediate: true })
})

watch(() => updateRequest, update)
</script>

<template>
  <Table.Provider>
    <Table.Root aria-label="이번 주 인기 도서 순위">
      <Table.Header>
        <Table.HeaderRow>
          <Table.ColumnHeader column="service">도서명</Table.ColumnHeader>
          <Table.ColumnHeader column="calls" data-opus-tabular-align="end">대출 건수</Table.ColumnHeader>
        </Table.HeaderRow>
      </Table.Header>
      <Table.Body manual v-slot="{ rows: ranked }">
        <UITabularRows>
          <Table.Row v-for="row in ranked" :key="row.id" :row-i-d="row.id">
            <Table.Cell :row-i-d="row.id" column="service" data-opus-tabular-primary>{{ row.cells.service }}</Table.Cell>
            <Table.Cell :row-i-d="row.id" column="calls" data-opus-tabular-numeric data-opus-tabular-align="end">{{ row.cells.calls }}회</Table.Cell>
          </Table.Row>
        </UITabularRows>
      </Table.Body>
    </Table.Root>
  </Table.Provider>
</template>
