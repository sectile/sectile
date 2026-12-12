<script setup lang="ts">
import { computed, watch } from 'vue'
import { Archive } from '@lucide/vue'
import { defineComponentHandlers, createDataTableComponents, useDataTable } from '@sectile/opus'

const removedIDs = defineModel<readonly string[]>('removedIDs', { default: () => [] })
const selectedCount = defineModel<number>('selectedCount', { default: 0 })

const initialRows = ['새벽의 도서관', '골목길 지도 읽기', '바다를 건너는 새', '느리게 걷는 계절'].map((name, index) => ({
  id: String(index + 1), kind: 'leaf' as const, cells: { select: null, name },
}))

const rows = computed(() => initialRows.filter(row => !removedIDs.value.includes(row.id)))

const table = useDataTable({
  source: request => ({
    ...request, rows: rows.value, viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: rows.value.length },
    visibleRowCount: { kind: 'known', value: rows.value.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'select' }, { id: 'name' }], headers: [] },
    removedRowIDs: removedIDs.value,
  }),
})

watch(rows, () => table.reload())

const Table = createDataTableComponents(table)

const selected = computed(() => {
  const selection = table.snapshot.value.state.rowSelection
  return rows.value.filter(row => selection.kind === 'all-matching'
    ? !selection.excludedRowIDs.includes(row.id)
    : selection.rowIDs.includes(row.id))
})

watch(() => selected.value.length, count => { selectedCount.value = count })

const archiveHandlers = defineComponentHandlers('Button', {
  click() {
    removedIDs.value = [...removedIDs.value, ...selected.value.map(row => row.id)]
    table.dispatch({ type: 'set-row-selection', selection: { kind: 'explicit-rows', rowIDs: [] } })
  },
})
</script>

<template>
  <div class="example-surface__bar">
    <UIButton :icon="Archive" size="sm" :disabled="!selected.length" v-bind="archiveHandlers">선택 도서 서고로 이관
    </UIButton>
  </div>
  <Table.Provider>
    <Table.Root aria-label="서고로 이관할 도서">
      <Table.Header>
        <Table.HeaderRow>
          <Table.ColumnHeader column="select">
            <Table.BulkSelectionControl :target="{ kind: 'all-matching' }" aria-label="도서 모두 선택" />
          </Table.ColumnHeader>
          <Table.ColumnHeader column="name">도서명</Table.ColumnHeader>
        </Table.HeaderRow>
      </Table.Header>
      <Table.Body manual v-slot="{ rows: currentRows }">
        <UITabularRows>
          <Table.Row v-for="row in currentRows" :key="row.id" :row-i-d="row.id">
            <Table.Cell :row-i-d="row.id" column="select">
              <Table.SelectionControl :row-i-d="row.id" name="projects" :value="row.id" :aria-label="`${row.cells.name} 선택`" />
            </Table.Cell>
            <Table.Cell :row-i-d="row.id" column="name" data-opus-tabular-primary>{{ row.cells.name }}</Table.Cell>
          </Table.Row>
        </UITabularRows>
      </Table.Body>
    </Table.Root>
  </Table.Provider>
</template>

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
</style>
