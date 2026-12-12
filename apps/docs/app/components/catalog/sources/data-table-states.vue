<script lang="ts">
export type ReplyMode = 'ok' | 'empty' | 'fail' | 'slow'
export type TableStatus = ReturnType<typeof import('@sectile/opus').useDataTable>['status']['value']

export const replyModes: readonly { readonly mode: ReplyMode; readonly label: string }[] = [
  { mode: 'ok', label: '정상 응답' },
  { mode: 'empty', label: '데이터 없음' },
  { mode: 'fail', label: '요청 실패' },
  { mode: 'slow', label: '응답 없음' },
]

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
import { createDataTableComponents, createTabularPredicates, createTabularSource, useDataTable } from '@sectile/opus'
import { computed, ref, watch } from 'vue'

const mode = defineModel<ReplyMode>('mode', { default: 'ok' })
const status = defineModel<TableStatus>('status', { default: 'not-loaded' })
const error = defineModel<string>('error', { default: '' })

const members = [
  { kind: 'leaf', id: '1', cells: { name: '민지', team: '디자인' } },
  { kind: 'leaf', id: '2', cells: { name: '서준', team: '개발' } },
  { kind: 'leaf', id: '3', cells: { name: '하은', team: '운영' } },
] as const

const predicates = createTabularPredicates()

// The source decides what the server would answer; the table decides what that means for the page.
const source = createTabularSource({
  columns: [{ id: 'name', capabilities: ['filter'] }, { id: 'team' }],
  source: {
    async read(request, { signal }) {
      await new Promise<void>(resolve => setTimeout(resolve, mode.value === 'slow' ? 10_000 : 700))
      signal.throwIfAborted()
      if (mode.value === 'fail') throw new Error('서버가 응답하지 못했습니다.')
      const rows = mode.value === 'empty' ? [] : members.filter(row => request.query.filters.every(filter =>
        predicates.contains(row, filter, (record, columnID) => record.cells[columnID as 'name' | 'team'])))
      return { rows }
    },
  },
})

// A request that stays pending for 1.5 s fails with a retryable TimeoutError.
const table = useDataTable({
  source,
  timeoutMs: 1500,
  onSourceError(reason) {
    // A rejected response is a Tabular error with a code; a failed or timed out request is an Error.
    const { name, code, message } = reason as { name?: string; code?: string; message?: string }
    error.value = `${name ?? code}: ${message}`
  },
})

const loading = computed(() => table.status.value === 'loading-initial' || table.status.value === 'refetching')
const search = ref('')

function applySearch() {
  if (search.value === '') table.dispatch({ type: 'remove-filter', id: 'name-search' })
  else table.dispatch({ type: 'set-filter', filter: { id: 'name-search', scope: 'column', columnID: 'name', predicate: 'contains', value: search.value } })
}

function loadFromScratch() {
  error.value = ''
  table.replaceResolver(source)
}

watch(table.status, value => { status.value = value }, { immediate: true })

const Table = createDataTableComponents(table)
</script>

<template>
  <div class="states-controls">
    <UIButton v-for="reply in replyModes" :key="reply.mode" size="sm" :variant="mode === reply.mode ? 'solid' : 'outline'"
      :aria-pressed="mode === reply.mode" @click="mode = reply.mode">{{ reply.label }}</UIButton>
  </div>
  <div class="states-controls">
    <input v-model="search" class="opus-field-control" data-opus-control-size="sm" aria-label="이름 검색" placeholder="이름 검색"
      @input="applySearch">
    <UIButton size="sm" variant="outline" @click="table.reload()">다시 불러오기</UIButton>
    <UIButton size="sm" variant="outline" :disabled="!loading" @click="table.cancel()">취소</UIButton>
    <UIButton size="sm" variant="outline" @click="loadFromScratch">처음부터 불러오기</UIButton>
  </div>
  <Table.Provider>
    <Table.Root aria-label="팀원">
      <Table.Header>
        <Table.HeaderRow>
          <Table.ColumnHeader column="name">이름</Table.ColumnHeader>
          <Table.ColumnHeader column="team">팀</Table.ColumnHeader>
        </Table.HeaderRow>
      </Table.Header>
      <Table.Body v-slot="{ row }">
        <Table.Cell column="name">{{ row.cells.name }}</Table.Cell>
        <Table.Cell column="team">{{ row.cells.team }}</Table.Cell>
      </Table.Body>
    </Table.Root>
  </Table.Provider>
</template>

<style scoped>
.states-controls {
  display: flex;
  flex-wrap: wrap;
  gap: var(--opus-space-xs);
  align-items: center;
  margin-block-end: var(--opus-space-sm);
}
</style>
