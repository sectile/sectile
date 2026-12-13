<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { createDataTableComponents, useActionBinding, useDataTable } from '@sectile/opus'

type Options = NonNullable<Parameters<typeof useDataTable>[0]>

// The source answers each request; a slow answer is what makes the table wait.
const { source } = defineProps<{ source: Options['source'] }>()

const requestedByButton = ref(false)

const table = useDataTable({
  source,
  defaultAccessState: { kind: 'page', page: 1, itemsPerPage: 8, visibleRowCount: null, pagination: null },
  onSourceStatusChange(status) {
    if (status !== 'loading-initial' && status !== 'refetching') requestedByButton.value = false
  },
})

// The application shows the table's load status, such as loading, ready, empty or failed.
const status = defineModel<typeof table.status.value>('status', { default: 'not-loaded' })

watch(table.status, value => { status.value = value }, { immediate: true })

const DataTable = createDataTableComponents(table)

const loading = computed(() => table.status.value === 'loading-initial' || table.status.value === 'refetching')

const reload = useActionBinding({
  pending: () => requestedByButton.value && loading.value,
  canInvoke: () => !loading.value,
  invoke() {
    table.reload()
    requestedByButton.value = true
  },
})
</script>

<template>
  <DataTable.Provider>
    <DataTable.Root>
      <DataTable.Caption>신착 도서</DataTable.Caption>
      <DataTable.Header>
        <DataTable.HeaderRow>
          <DataTable.ColumnHeader column="title">도서명</DataTable.ColumnHeader>
          <DataTable.ColumnHeader column="author">저자</DataTable.ColumnHeader>
          <DataTable.ColumnHeader column="status">대출 상태</DataTable.ColumnHeader>
        </DataTable.HeaderRow>
      </DataTable.Header>
      <DataTable.Body v-slot="{ row }">
        <DataTable.Cell column="title">{{ row.cells.title }}</DataTable.Cell>
        <DataTable.Cell column="author">{{ row.cells.author }}</DataTable.Cell>
        <DataTable.Cell column="status">{{ row.cells.status }}</DataTable.Cell>
      </DataTable.Body>
    </DataTable.Root>
  </DataTable.Provider>
  <div class="table-actions">
    <UIButton size="sm" variant="outline" :action="reload">다시 불러오기</UIButton>
  </div>
</template>

<style scoped>
.table-actions {
  display: flex;
  justify-content: end;
  margin-block-start: var(--opus-space-sm);
}
</style>
