<script lang="ts">
export const pageSize = 6

</script>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { createDataTableComponents, useActionBinding, useDataTable } from '@sectile/opus'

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

// A page reports its neighbors only once its own answer arrives, so while a page loads the table offers no
// previous or next page. The buttons stay in the page and keep focus: the one that was pressed shows the wait,
// and a button that cannot be used is unavailable, not removed from the Tab order.
const loading = computed(() => table.requestState.value.pendingRequest !== null)
const direction = ref<'previous' | 'next'>('next')

const move = (target: 'previous' | 'next') => {
  const current = pagination.value
  if (!current) return
  direction.value = target
  goTo(target === 'next' ? current.page + 1 : current.page - 1)
}

const previousPage = useActionBinding({
  pending: () => loading.value && direction.value === 'previous',
  canInvoke: () => !loading.value && pagination.value?.hasPrevious === true,
  invoke: () => move('previous'),
})

const nextPage = useActionBinding({
  pending: () => loading.value && direction.value === 'next',
  canInvoke: () => !loading.value && pagination.value?.hasNext === true,
  invoke: () => move('next'),
})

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
    <nav class="page-controls" aria-label="소장 도서 페이지">
      <UIIconButton size="sm" variant="outline" :icon="ChevronLeft" label="이전 페이지" :action="previousPage" />
      <UIIconButton size="sm" variant="outline" :icon="ChevronRight" label="다음 페이지" :action="nextPage" />
    </nav>
  </DataTable.Provider>
</template>

<style scoped>
.page-controls {
  display: flex;
  justify-content: end;
  gap: var(--opus-space-sm);
  margin-block-start: var(--opus-space-sm);
}
</style>
