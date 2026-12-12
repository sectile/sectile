<script lang="ts">
type ExampleResult = { rows: readonly { id: string | number }[] }

export const total = 192

export type TableStatus = ReturnType<typeof import('@sectile/opus').useDataTable>['status']['value']

export const isLoading = (status: TableStatus) => status === 'loading-initial' || status === 'refetching'
export const isFailed = (status: TableStatus) => status === 'error-initial' || status === 'error-refetch'
</script>

<script setup lang="ts">
import { createDataTableComponents, defineComponentHandlers, useActionBinding, useDataTable } from '@sectile/opus'
import { defineComponent, ref, useTemplateRef, watch } from 'vue'

const batch = 24

const access = (size: number, revision: number) => ({
  kind: 'window' as const,
  window: { start: 0, size, total, revision, requestGeneration: 0, pending: null },
})

const requestedByButton = ref(false)

const table = useDataTable({
  defaultAccessState: access(batch, 0),
  onSourceStatusChange(status) {
    if (!isLoading(status)) requestedByButton.value = false
  },
  source: async (request, { signal }) => {
    const count = request.access.kind === 'window' ? request.access.count : batch
    if (count > batch) await new Promise<void>(resolve => setTimeout(resolve, 350))
    signal.throwIfAborted()

    const rows = Array.from({ length: count }, (_, index) => ({
      kind: 'leaf' as const, id: String(index + 1),
      cells: { name: ['설정 저장', '자료 다운로드', '문서 검색', '팀 초대'][index % 4]!, number: index + 1 },
    }))
    return {
      ...request, rows, viewRevision: request.requestID,
      matchingLeafCount: { kind: 'known', value: total },
      visibleRowCount: { kind: 'known', value: total },
      columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'number' }, { id: 'name' }], headers: [] },
      removedRowIDs: [],
    }
  },
})

const status = table.status

const requestStatus = defineModel<TableStatus>('status', { default: 'not-loaded' })

watch(table.status, status => { requestStatus.value = status }, { immediate: true })

const rowCount = defineModel<number>('rowCount', { default: 0 })

const scrollport = useTemplateRef<HTMLElement>('scrollport')

const Table = createDataTableComponents(table)

function loadMore() {
  const current = table.snapshot.value.state.accessState
  if (isLoading(status.value) || current.kind !== 'window') return false
  if (isFailed(status.value)) {
    table.reload()
    return true
  }
  const { size, revision } = current.window
  if (size >= total) return false
  return table.dispatch({ type: 'set-access', accessState: access(Math.min(size + batch, total), revision + 1) }).ok
}

const loadNextPage = useActionBinding({
  pending: () => requestedByButton.value && isLoading(status.value),
  canInvoke: () => !isLoading(status.value),
  invoke() {
    requestedByButton.value = loadMore()
  },
})

const sentinelHandlers = defineComponentHandlers('InView', {
  'enter'() {
    if (!isFailed(status.value)) loadMore()
  },
})

const ReportResult = defineComponent(
  (props: ExampleResult) => {
    watch(
      () => [props.rows] as const,
      ([rows]) => { rowCount.value = rows.length },
      { immediate: true },
    )
    return () => null
  },
  { props: ['rows'] },
)
</script>

<template>
  <Table.Provider v-slot="{ rows }">
      <div ref="scrollport" class="event-scroll" data-opus-tabular-scroll role="region" tabindex="0" aria-label="처리 기록 스크롤">
          <Table.Root aria-label="처리 기록">
            <Table.Header>
              <Table.HeaderRow>
                <Table.ColumnHeader column="number">기록 번호</Table.ColumnHeader>
                <Table.ColumnHeader column="name">활동</Table.ColumnHeader>
              </Table.HeaderRow>
            </Table.Header>
            <Table.Body v-slot="{ row }">
              <Table.Cell column="number" data-opus-tabular-numeric>#{{ row.cells.number }}</Table.Cell>
              <Table.Cell column="name">{{ row.cells.name }}</Table.Cell>
            </Table.Body>
          </Table.Root>
          <UIInView v-if="scrollport && rows.length < total" :root="scrollport" root-margin="0px 0px 384px 0px"
            aria-hidden="true" class="event-end" v-bind="sentinelHandlers" />
        </div><UIButton v-if="rows.length < total" size="sm" variant="outline" :action="loadNextPage">
          {{ isFailed(status) ? "다시 시도" : "다음 기록 불러오기" }}
        </UIButton>
        <ReportResult :rows="rows" />
    </Table.Provider>
</template>

<style scoped>
.event-scroll { block-size: 19rem; }
.event-end { block-size: 1px; }
</style>
