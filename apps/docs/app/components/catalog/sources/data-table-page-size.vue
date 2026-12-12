<script lang="ts">
type ExampleResult = { accessState: { kind: 'page'; page: number } | undefined; rows: readonly { id: string | number }[] }

export const total = 37

export type VisibleRange = readonly [first: string | number | undefined, last: string | number | undefined]
</script>

<script setup lang="ts">
import { defineComponent, watch } from 'vue'
import { createDataTableComponents, createTabularSource, useDataTable } from '@sectile/opus'

const visibleRange = defineModel<VisibleRange>('visibleRange')

const sizes = [4, 8, 12]

const pageAccess = (page: number, itemsPerPage: number) => ({
  kind: 'page' as const, page, itemsPerPage, visibleRowCount: null, pagination: null,
})

const source = createTabularSource({
  columns: [{ id: 'title' }],
  source: {
    read(request) {
      const { page, itemsPerPage } = request.access.kind === 'page' ? request.access : pageAccess(1, sizes[0]!)
      const start = (page - 1) * itemsPerPage
      const rows = Array.from({ length: Math.min(itemsPerPage, total - start) }, (_, index) => {
        const id = start + index + 1
        return { id: String(id), kind: 'leaf' as const, cells: { title: `신착 도서 ${id}번` } }
      })
      return { rows, matchingLeafCount: total, visibleRowCount: total }
    },
  },
})

const table = useDataTable({ source, defaultAccessState: pageAccess(3, sizes[0]!) })

const DataTable = createDataTableComponents(table)

function setSize(size: number, page: number, previousSize: number) {
  const first = (page - 1) * previousSize
  table.dispatch({ type: 'set-access', accessState: pageAccess(Math.floor(first / size) + 1, size) })
}

const ReportResult = defineComponent(
  (props: ExampleResult) => {
    watch(
      () => [props.accessState, props.rows] as const,
      ([accessState, rows]) => { visibleRange.value = accessState ? [rows[0]?.id, rows.at(-1)?.id] : undefined },
      { immediate: true },
    )
    return () => null
  },
  { props: ['accessState','rows'] },
)
</script>

<template>
  <DataTable.Provider v-slot="{ accessState, rows }">
      <template v-if="accessState.kind === 'page'">
          <div class="example-surface__bar">
            <strong>페이지당 행</strong>
            <div>
              <UIToggleButton v-for="size in sizes" :key="size" size="sm" variant="ghost"
                :model-value="size === accessState.itemsPerPage" @update:model-value="setSize(size, accessState.page, accessState.itemsPerPage)">
                {{ size }}행
              </UIToggleButton>
            </div>
          </div>
          <DataTable.Root aria-label="신착 도서">
            <DataTable.Header>
              <DataTable.HeaderRow><DataTable.ColumnHeader column="title">도서</DataTable.ColumnHeader></DataTable.HeaderRow>
            </DataTable.Header>
            <DataTable.Body v-slot="{ row }"><DataTable.Cell column="title">{{ row.cells.title }}</DataTable.Cell></DataTable.Body>
          </DataTable.Root>
        </template>
        <ReportResult :access-state="accessState.kind === 'page' ? accessState : undefined" :rows="rows" />
    </DataTable.Provider>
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
