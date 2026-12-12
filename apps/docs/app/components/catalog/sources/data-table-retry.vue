<script lang="ts">
export type ServiceStatus = { id: string; service: string; status: string }
type ReadStatuses = (signal: AbortSignal) => Promise<readonly ServiceStatus[]>

export type TableStatus = ReturnType<typeof import('@sectile/opus').useDataTable>['status']['value']

export const isLoading = (status: TableStatus) => status === 'loading-initial' || status === 'refetching'
export const isFailed = (status: TableStatus) => status === 'error-initial' || status === 'error-refetch'
</script>

<script setup lang="ts">
import { createDataTableComponents, createTabularSource, useActionBinding, useDataTable } from '@sectile/opus'
import { ref, watch } from 'vue'

const { readStatuses, reloadRequest = 0 } = defineProps<{ readStatuses: ReadStatuses; reloadRequest?: number }>()

const requestStatus = defineModel<TableStatus>('status', { default: 'not-loaded' })

const requestedByButton = ref(false)

const table = useDataTable({
  onSourceStatusChange(status) {
    if (!isLoading(status)) requestedByButton.value = false
  },
  source: createTabularSource({
    columns: [{ id: 'service' }, { id: 'status' }],
    source: {
      async read(_request, { signal }) {
        const statuses = await readStatuses(signal)
        return {
          rows: statuses.map(({ id, service, status }) => ({
            kind: 'leaf' as const,
            id,
            cells: { service, status },
          })),
        }
      },
    },
  }),
})

function reload() {
  requestedByButton.value = true
  table.reload()
}

watch(table.status, status => { requestStatus.value = status }, { immediate: true })

watch(() => reloadRequest, reload)

const Table = createDataTableComponents(table)

const requestAgain = useActionBinding({
  pending: () => requestedByButton.value && isLoading(table.status.value),
  canInvoke: () => !isLoading(table.status.value),
  invoke: reload,
})
</script>

<template>
  <Table.Provider>
    <Table.Root aria-label="서비스 상태">
      <Table.Header>
        <Table.HeaderRow>
          <Table.ColumnHeader column="service">서비스</Table.ColumnHeader>
          <Table.ColumnHeader column="status">상태</Table.ColumnHeader>
        </Table.HeaderRow>
      </Table.Header>
      <Table.Body v-slot="{ row }">
        <Table.Cell column="service">{{ row.cells.service }}</Table.Cell>
        <Table.Cell column="status">{{ row.cells.status }}</Table.Cell>
      </Table.Body>
    </Table.Root>
  </Table.Provider>
  <div class="table-actions">
    <UIButton size="sm" :variant="isFailed(table.status.value) ? 'solid' : 'outline'" :action="requestAgain">
      {{ isFailed(table.status.value) ? '다시 시도' : '다시 불러오기' }}
    </UIButton>
  </div>
</template>

<style scoped>
.table-actions {
  display: flex;
  justify-content: end;
  margin-block-start: var(--opus-space-sm);
}
</style>
