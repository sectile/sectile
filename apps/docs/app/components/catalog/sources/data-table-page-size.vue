<script lang="ts">
// The first and last position, counted from 1, of the rows the page shows.
export type VisibleRange = readonly [first: number, last: number]
</script>

<script setup lang="ts">
import { createDataTableComponents, createTabularSource, useDataTable, type TabularSourceResult } from '@sectile/opus'
import { computed, useId, watch } from 'vue'

type Row = Extract<TabularSourceResult['rows'][number], { readonly kind: 'leaf' }>

const { rows: books } = defineProps<{ rows: readonly Row[] }>()

const pageSize = defineModel<number>('pageSize', { default: 4 })

const sizes = [4, 8, 12].map(size => ({ value: String(size), label: `${size}행` }))

const size = computed({
  get: () => String(pageSize.value),
  set: value => { pageSize.value = Number(value ?? 4) },
})

const sizeLabel = useId()

const visibleRange = defineModel<VisibleRange>('visibleRange')

const total = books.length

const source = createTabularSource({
  columns: [{ id: 'callNumber' }, { id: 'title' }],
  source: {
    read({ access }) {
      const { page, itemsPerPage } = access.kind === 'page' ? access : { page: 1, itemsPerPage: pageSize.value }
      const start = (page - 1) * itemsPerPage
      return { rows: books.slice(start, start + itemsPerPage), total }
    },
  },
})

const table = useDataTable({
  source,
  // The table starts on the third page of the first size.
  defaultAccessState: { kind: 'page', page: 3, itemsPerPage: pageSize.value, visibleRowCount: null, pagination: null },
})

const DataTable = createDataTableComponents(table)

// The table moves to the page of the new size that holds the first row the person was reading.
watch(pageSize, itemsPerPage => { table.dispatch({ type: 'set-items-per-page', itemsPerPage }) })

watch(() => table.pagination.value, current => {
  visibleRange.value = current ? [(current.page - 1) * current.itemsPerPage + 1, Math.min(current.page * current.itemsPerPage, total)] : undefined
}, { immediate: true })
</script>

<template>
  <div class="page-size">
    <span :id="sizeLabel" class="page-size__label">페이지당 행</span>
    <UISelect v-model="size" :options="sizes" :aria-labelledby="sizeLabel" size="sm" />
  </div>
  <div data-opus-tabular-scroll tabindex="0" role="region" aria-label="신착 도서 스크롤 영역">
    <DataTable.Provider>
      <DataTable.Root aria-label="신착 도서">
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="callNumber">청구기호</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="title">도서명</DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body v-slot="{ row }">
          <DataTable.Cell column="callNumber" data-opus-tabular-numeric>{{ row.cells.callNumber }}</DataTable.Cell>
          <DataTable.Cell column="title">{{ row.cells.title }}</DataTable.Cell>
        </DataTable.Body>
      </DataTable.Root>
    </DataTable.Provider>
  </div>
</template>

<style scoped>
.page-size {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-sm);
  margin-block-end: var(--opus-space-sm);
}

.page-size__label {
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-body-sm);
}
</style>
