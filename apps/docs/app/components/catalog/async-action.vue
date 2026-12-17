<script setup lang="ts">
import type { AsyncActionState } from '@sectile/opus'
import { ref } from 'vue'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import AsyncActionDemo from './sources/async-action.vue'

const status = ref<AsyncActionState<string>['status']>('idle')

const rows = [['기록', '상태'], ['배포 확인', '완료'], ['안내 문서 검토', '대기']]

// The mock export fails its first request only, so the reader meets the retry.
const harness = createInternalPreviewHarness(
  (_request: void) => rows.map(row => row.join(',')).join('\n'),
  { settings: { delayMs: 1200 } },
)
harness.failNext()
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <AsyncActionDemo v-model:status="status" :create-export="harness.read" />
    <template #footer>
      <output>
        {{ status === 'pending' ? '준비 중…' : status === 'failed' ? '준비에 실패했습니다. 다시 시도해 주세요.' : status === 'succeeded' ? 'CSV 준비 완료' : '내보내기 대기 중' }}
      </output>
    </template>
  </InternalExample>
</template>
