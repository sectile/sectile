<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { createDataTableComponents, createTabularSource, useActionBinding, useDataTable } from '@sectile/opus'

const users = [
  { kind: 'leaf', id: '1', cells: { name: '민지', team: '디자인' } },
  { kind: 'leaf', id: '2', cells: { name: '서준', team: '개발' } },
] as const

const requestedByButton = ref(false)

const table = useDataTable({
  onSourceStatusChange(status) {
    if (status !== 'loading-initial' && status !== 'refetching') requestedByButton.value = false
  },
  source: createTabularSource({
    columns: [{ id: 'name' }, { id: 'team' }],
    source: {
      async read(_request, { signal }) {
        await new Promise<void>(resolve => setTimeout(resolve, 700))
        signal.throwIfAborted()
        return { rows: users }
      },
    },
  }),
})

const loaded = defineModel<boolean>('loaded', { default: false })

watch(table.status, status => { loaded.value = status === 'ready' }, { immediate: true })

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
      <DataTable.Caption>사용자</DataTable.Caption>
      <DataTable.Header>
        <DataTable.HeaderRow>
          <DataTable.ColumnHeader column="name">이름</DataTable.ColumnHeader>
          <DataTable.ColumnHeader column="team">팀</DataTable.ColumnHeader>
        </DataTable.HeaderRow>
      </DataTable.Header>
      <DataTable.Body v-slot="{ row }">
        <DataTable.Cell column="name">{{ row.cells.name }}</DataTable.Cell>
        <DataTable.Cell column="team">{{ row.cells.team }}</DataTable.Cell>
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
