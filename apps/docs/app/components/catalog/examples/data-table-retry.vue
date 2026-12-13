<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import Example, { type TableStatus, type BranchStatus } from '../sources/data-table-retry.vue'

const status = ref<TableStatus>('not-loaded')

const branches: readonly BranchStatus[] = [
  { id: 'central', branch: '중앙도서관', status: '정상 운영' },
  { id: 'dongbaek', branch: '동백분관', status: '서가 정리로 일부 열람실 휴관' },
]

// The preview harness owns the latency, the failures and the empty answer; the example only reads its answer.
// The first request fails once, so the table starts on its retry. The failure is armed here and not in the
// initial settings, so "설정 초기화" returns to normal answers instead of arming it again.
const harness = createInternalPreviewHarness<undefined, readonly BranchStatus[]>(() => branches, {
  settings: { delayMs: 600 },
  empty: () => [],
})
harness.failNext()

const readStatuses = (signal: AbortSignal) => harness.read(undefined, { signal })

const messages: Readonly<Record<TableStatus, string>> = {
  'not-loaded': '아직 요청 전입니다',
  'loading-initial': '운영 현황을 불러오는 중입니다',
  'refetching': '운영 현황을 다시 불러오는 중입니다',
  'ready': `도서관 ${branches.length}곳의 최신 응답`,
  'stale': '요청을 취소했습니다. 마지막 응답을 표시합니다',
  'empty-no-data': '응답에 도서관이 없습니다',
  'empty-no-matches': '응답에 도서관이 없습니다',
  'error-initial': '불러오지 못했습니다. 본문의 다시 시도를 눌러 보세요',
  'error-refetch': '불러오지 못했습니다. 마지막 응답을 표시합니다',
}
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:status="status" :read-statuses="readStatuses" />
    <template #footer>
      <output aria-live="polite">{{ messages[status] }}</output>
    </template>
  </InternalExample>
</template>
