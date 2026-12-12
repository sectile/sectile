<script setup lang="ts">
import { ref } from 'vue'
import Example, { isFailed, isLoading, type TableStatus, type ServiceStatus } from '../sources/data-table-retry.vue'

const status = ref<TableStatus>('not-loaded')
const reloadRequest = ref(0)

let failNext = false
async function readStatuses(signal: AbortSignal): Promise<readonly ServiceStatus[]> {
  const fail = failNext
  failNext = false
  await new Promise<void>(resolve => setTimeout(resolve, 400))
  signal.throwIfAborted()
  if (fail) throw new Error('일시적으로 응답하지 않습니다.')
  return [
    { id: 'docs', service: '문서', status: '정상' },
    { id: 'search', service: '검색', status: '점검 완료' },
  ]
}

function simulateFailure() {
  failNext = true
  reloadRequest.value += 1
}
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" :disabled="isLoading(status)" @click="simulateFailure">
        오류 재현
      </UIButton>
    </template>
    <Example v-model:status="status" :reload-request="reloadRequest" :read-statuses="readStatuses" />
    <template #footer>
      <output aria-live="polite">
        {{ isFailed(status) ? '불러오지 못했습니다. 마지막 응답을 표시합니다.'
          : status === 'ready' ? '서비스 2개의 최신 응답' : '표를 불러오는 중' }}
      </output>
    </template>
  </InternalExample>
</template>
