<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import Example, { isFailed, isLoading, type TableStatus, type BranchStatus } from '../sources/data-table-retry.vue'

const status = ref<TableStatus>('not-loaded')
const reloadRequest = ref(0)

const branches: readonly BranchStatus[] = [
  { id: 'central', branch: '중앙도서관', status: '정상 운영' },
  { id: 'baekdong', branch: '동백분관', status: '서가 정리로 일부 열람실 휴관' },
]

// The preview harness owns the latency, the failures and the empty answer; the example only reads its answer.
const harness = createInternalPreviewHarness<undefined, readonly BranchStatus[]>(() => branches, {
  settings: { delayMs: 600 },
  empty: () => [],
})

const readStatuses = (signal: AbortSignal) => harness.read(undefined, { signal })

function simulateFailure() {
  harness.failNext()
  reloadRequest.value += 1
}
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" :disabled="isLoading(status)" @click="simulateFailure">
        오류 재현
      </UIButton>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:status="status" :reload-request="reloadRequest" :read-statuses="readStatuses" />
    <template #footer>
      <output aria-live="polite">
        {{ isFailed(status) ? '불러오지 못했습니다. 마지막 응답을 표시합니다.'
          : status === 'ready' ? `도서관 ${branches.length}곳의 최신 응답`
            : status === 'empty-no-data' ? '응답에 도서관이 없습니다' : '표를 불러오는 중' }}
      </output>
    </template>
  </InternalExample>
</template>
