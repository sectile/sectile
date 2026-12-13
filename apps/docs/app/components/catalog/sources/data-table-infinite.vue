<script lang="ts">
type ExampleResult = { rows: readonly { id: string | number }[] }

/** Rows asked for at a time; the source never reports the whole list, the table learns it from the last response. */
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

type Options = NonNullable<Parameters<typeof useDataTable>[0]>

// `source` answers a window of rows; it reports no total, so the table reads it off the last, shorter answer.
const { source } = defineProps<{ source: Options['source'] }>()

const access = (start: number, revision: number) => ({
  kind: 'window' as const,
  window: { start, size: batch, total: null, revision, requestGeneration: 0, pending: null },
})

const table = useDataTable({
  defaultAccessState: access(0, 0),
  windowBlockSize: batch,
  limits: { maxRetainedWindowRows: retained },
  source,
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

const DataTable = createDataTableComponents(table)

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
  <DataTable.Provider v-slot="{ rows }">
    <div ref="scrollport" class="event-scroll" data-opus-tabular-scroll role="region" tabindex="0" aria-label="소장 도서 스크롤">
      <DataTable.Root aria-label="소장 도서">
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="callNumber">청구기호</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="title">도서명</DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body>
          <template #default="{ row }">
            <DataTable.Cell column="callNumber" data-opus-tabular-numeric>{{ row.cells.callNumber }}</DataTable.Cell>
            <DataTable.Cell column="title">{{ row.cells.title }}</DataTable.Cell>
          </template>
          <template #gap="{ count }">
            <span class="event-gap">{{ count === null ? '아직 불러오지 않은 도서가 있습니다' : `앞서 본 도서 ${count}권은 메모리에서 비웠습니다` }}</span>
          </template>
        </DataTable.Body>
      </DataTable.Root>
      <UIInView v-if="scrollport && !finished" :root="scrollport" root-margin="0px 0px 384px 0px"
        aria-hidden="true" class="event-end" v-bind="sentinelHandlers" />
    </div>
    <!-- The button stays after the last window so a focused button keeps focus; it just has nothing left to load. -->
    <UIButton size="sm" variant="outline" :action="loadNext">
      {{ finished ? '모든 도서를 불러왔습니다' : '다음 도서 불러오기' }}
    </UIButton>
    <ReportResult :rows="rows" />
  </DataTable.Provider>
</template>

<style scoped>
.event-scroll { block-size: 19rem; }
.event-end { block-size: 1px; }
.event-gap { color: var(--opus-color-text-muted); font-size: var(--opus-font-size-body-sm); }
</style>
