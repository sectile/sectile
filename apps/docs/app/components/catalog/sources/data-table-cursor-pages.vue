<script lang="ts">
export const pageSize = 6

</script>

<script setup lang="ts">
import { computed, watch } from 'vue'
import { createDataTableComponents, useDataTable } from '@sectile/opus'

type Options = NonNullable<Parameters<typeof useDataTable>[0]>

// The source knows neither the page count nor the total. It answers each page with the cursors of its
// neighbors, and Tabular asks for a page only with a cursor it was given.
const { source } = defineProps<{ source: Options['source'] }>()

const page = defineModel<number>('page')

const pageAccess = (next: number) => ({
  kind: 'page' as const, page: next, itemsPerPage: pageSize, visibleRowCount: null, pagination: null,
})

const table = useDataTable({ source, defaultAccessState: pageAccess(1) })

const pagination = table.pagination

const DataTable = createDataTableComponents(table)

const goTo = (next: number) => { table.dispatch({ type: 'set-access', accessState: pageAccess(next) }) }

// A page reports its neighbors only once its own answer arrives, so the pager waits while a page loads.
const loading = computed(() => table.requestState.value.pendingRequest !== null)

watch(() => pagination.value?.page, current => { page.value = current }, { immediate: true })

// The application shows the table's load status next to the page.
const status = defineModel<typeof table.status.value>('status', { default: 'not-loaded' })

watch(table.status, value => { status.value = value }, { immediate: true })
</script>

<template>
  <DataTable.Provider>
    <DataTable.Root aria-label="소장 도서">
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
    <UICursorPagination
      v-if="pagination"
      class="page-controls"
      :model-value="pagination.page"
      :has-previous="pagination.hasPrevious"
      :has-next="pagination.hasNext"
      :loading
      label="소장 도서 페이지"
      @update:model-value="goTo"
    />
  </DataTable.Provider>
</template>

<style scoped>
.page-controls {
  justify-content: end;
  margin-block-start: var(--opus-space-sm);
}
</style>
