<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import Example, { isFailed, isLoading, type TableStatus, type ServiceStatus } from '../sources/data-table-retry.vue'

const status = ref<TableStatus>('not-loaded')
const reloadRequest = ref(0)

const services: readonly ServiceStatus[] = [
  { id: 'docs', service: '문서', status: '정상' },
  { id: 'search', service: '검색', status: '점검 완료' },
]

// The preview harness owns the latency, the failures and the empty answer; the example only reads its answer.
const harness = createInternalPreviewHarness<undefined, readonly ServiceStatus[]>(() => services, {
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
          : status === 'ready' ? `서비스 ${services.length}개의 최신 응답`
            : status === 'empty-no-data' ? '응답에 서비스가 없습니다' : '표를 불러오는 중' }}
      </output>
    </template>
  </InternalExample>
</template>
