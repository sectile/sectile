<script lang="ts">
export type TableStatus = ReturnType<typeof import('@sectile/opus').useDataTable>['status']['value']

export const statusLabels: Readonly<Record<TableStatus, string>> = {
  'not-loaded': '아직 요청 전',
  'loading-initial': '처음 불러오는 중',
  'refetching': '이전 행을 둔 채 다시 불러오는 중',
  'ready': '표시 중',
  'stale': '취소됨, 이전 행 유지',
  'empty-no-data': '데이터 없음',
  'empty-no-matches': '검색 결과 없음',
  'error-initial': '처음 불러오기 실패',
  'error-refetch': '다시 불러오기 실패, 이전 행 유지',
}
</script>

<script setup lang="ts">
import { createDataTableComponents, useActionBinding, useDataTable } from '@sectile/opus'
import { computed, ref, watch } from 'vue'

type Options = NonNullable<Parameters<typeof useDataTable>[0]>

// The source answers like a server; the table decides what each answer means for the page.
const { source } = defineProps<{ source: Options['source'] }>()

const status = defineModel<TableStatus>('status', { default: 'not-loaded' })
const error = defineModel<string>('error', { default: '' })

// A request that stays pending for 1.5 s fails with a retryable TimeoutError.
const table = useDataTable({
  source,
  timeoutMs: 1500,
  defaultAccessState: { kind: 'page', page: 1, itemsPerPage: 8, visibleRowCount: null, pagination: null },
  onSourceError(reason) {
    // A timed out request is a TimeoutError; a failure that `retryable: false` marks cannot be fixed by asking again.
    const { name, retryable } = reason as { name?: string; retryable?: boolean }
    error.value = name === 'TimeoutError' ? '응답이 늦어 요청을 멈췄습니다'
      : retryable === false ? '다시 요청해도 같은 오류가 납니다' : '서버가 요청을 처리하지 못했습니다'
  },
})

const loading = computed(() => table.status.value === 'loading-initial' || table.status.value === 'refetching')

// The button that cancels stays in the Tab order when there is nothing to cancel, so pressing it keeps focus.
const cancelRequest = useActionBinding({
  pending: () => false,
  canInvoke: () => loading.value,
  invoke() { table.cancel() },
})
const search = ref('')

function applySearch() {
  if (search.value === '') table.dispatch({ type: 'remove-filter', id: 'title-search' })
  else table.dispatch({ type: 'set-filter', filter: { id: 'title-search', scope: 'column', columnID: 'title', predicate: 'contains', value: search.value } })
}

function loadFromScratch() {
  error.value = ''
  table.replaceResolver(source)
}

watch(table.status, value => { status.value = value }, { immediate: true })

const DataTable = createDataTableComponents(table)
</script>

<template>
  <div class="states-controls">
    <UISearchField v-model="search" class="states-search" size="sm" label="도서명 검색" placeholder="도서명 검색" :debounce="250" @search="applySearch" />
    <UIButton size="sm" variant="outline" @click="table.reload()">다시 불러오기</UIButton>
    <UIButton size="sm" variant="outline" :action="cancelRequest">취소</UIButton>
    <UIButton size="sm" variant="outline" @click="loadFromScratch">처음부터 불러오기</UIButton>
  </div>
  <DataTable.Provider>
    <DataTable.Root aria-label="도서 검색">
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
</template>

<style scoped>
.states-controls {
  display: flex;
  flex-wrap: wrap;
  gap: var(--opus-space-xs);
  align-items: center;
  margin-block-end: var(--opus-space-sm);
}

.states-search {
  flex: 1 1 12rem;
  max-inline-size: 20rem;
}
</style>
