<script lang="ts">
type ExampleResult = { rows: readonly { id: string | number }[] }

/** Rows of the whole list; the source never reports it, the table learns it from the last response. */
const records = 100

export const batch = 20

/** At most this many rows stay in memory; older blocks are released and shown as gaps. */
export const retained = 60

export type TableStatus = ReturnType<typeof import('@sectile/opus').useDataTable>['status']['value']

export const isFailed = (status: TableStatus) => status === 'error-initial' || status === 'error-refetch'

export interface InfiniteReport { readonly end: number; readonly total: number | null; readonly rows: number }
</script>

<script setup lang="ts">
import { createDataTableComponents, defineComponentHandlers, useActionBinding, useDataTable } from '@sectile/opus'
import { computed, defineComponent, useTemplateRef, watch } from 'vue'

const access = (start: number, revision: number) => ({
  kind: 'window' as const,
  window: { start, size: batch, total: null, revision, requestGeneration: 0, pending: null },
})

const table = useDataTable({
  defaultAccessState: access(0, 0),
  windowBlockSize: batch,
  limits: { maxRetainedWindowRows: retained },
  source: async (request, { signal }) => {
    const { start, count } = request.access.kind === 'window' ? request.access : { start: 0, count: batch }
    await new Promise<void>(resolve => setTimeout(resolve, start === 0 ? 0 : 350))
    signal.throwIfAborted()

    const rows = Array.from({ length: Math.max(0, Math.min(count, records - start)) }, (_, index) => {
      const id = start + index + 1
      return {
        kind: 'leaf' as const, id: String(id),
        cells: { name: ['설정 저장', '자료 다운로드', '문서 검색', '팀 초대'][id % 4]!, number: id },
      }
    })
    return {
      ...request, rows, viewRevision: request.requestID,
      matchingLeafCount: { kind: 'unknown' },
      visibleRowCount: { kind: 'unknown' },
      columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'number' }, { id: 'name' }], headers: [] },
      removedRowIDs: [],
    }
  },
})

const status = table.status

const requestStatus = defineModel<TableStatus>('status', { default: 'not-loaded' })

watch(table.status, value => { requestStatus.value = value }, { immediate: true })

const report = defineModel<InfiniteReport>('report', { default: () => ({ end: 0, total: null, rows: 0 }) })

const viewport = computed(() => {
  const current = table.snapshot.value.state.accessState
  return current.kind === 'window' ? current.window : null
})

const pending = computed(() => table.requestState.value.pendingRequest !== null)

const finished = computed(() => viewport.value !== null && viewport.value.total !== null && viewport.value.start + viewport.value.size >= viewport.value.total)

const scrollport = useTemplateRef<HTMLElement>('scrollport')

const Table = createDataTableComponents(table)

function loadMore() {
  const current = viewport.value
  if (current === null || pending.value || finished.value) return false
  if (isFailed(status.value)) {
    table.reload()
    return true
  }
  return table.dispatch({ type: 'set-access', accessState: access(current.start + batch, current.revision + 1) }).ok
}

const loadNext = useActionBinding({
  pending: () => pending.value,
  canInvoke: () => !pending.value && !finished.value,
  invoke() {
    loadMore()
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
      () => [props.rows, viewport.value] as const,
      ([rows, current]) => {
        report.value = { end: current === null ? 0 : current.start + current.size, total: current?.total ?? null, rows: rows.length }
      },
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
        <Table.Body>
          <template #default="{ row }">
            <Table.Cell column="number" data-opus-tabular-numeric>#{{ row.cells.number }}</Table.Cell>
            <Table.Cell column="name">{{ row.cells.name }}</Table.Cell>
          </template>
          <template #gap="{ count }">
            <span class="event-gap">{{ count === null ? '아직 불러오지 않은 기록이 있습니다' : `이전 기록 ${count}건은 메모리에서 비웠습니다` }}</span>
          </template>
        </Table.Body>
      </Table.Root>
      <UIInView v-if="scrollport && !finished" :root="scrollport" root-margin="0px 0px 384px 0px"
        aria-hidden="true" class="event-end" v-bind="sentinelHandlers" />
    </div>
    <UIButton v-if="!finished" size="sm" variant="outline" :action="loadNext">
      {{ isFailed(status) ? "다시 시도" : "다음 기록 불러오기" }}
    </UIButton>
    <ReportResult :rows="rows" />
  </Table.Provider>
</template>

<style scoped>
.event-scroll { block-size: 19rem; }
.event-end { block-size: 1px; }
.event-gap { color: var(--opus-color-text-muted); font-size: var(--opus-font-size-body-sm); }
</style>
