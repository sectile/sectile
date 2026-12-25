<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import Example from '../sources/feed-newer.vue'

const notifications = [
  { id: 'review', title: '정산 내역 검토 요청', time: '09:20' },
  { id: 'access', title: '거래 내역 접근 권한 승인', time: '09:46' },
  { id: 'comments', title: '정산표에 답변 등록', time: '10:04' },
  { id: 'export', title: '검토용 CSV 생성 완료', time: '10:19' },
]

const initialNotifications = notifications.slice(0, 2)

const status = ref('')

// The preview harness answers with the notifications after the last one shown, as a server would.
const harness = createInternalPreviewHarness<string | null, typeof notifications>(
  after => notifications.slice(notifications.findIndex(notice => notice.id === after) + 1),
  { settings: { delayMs: 500 }, empty: () => [] },
)

const readNewer = (after: string | null, signal: AbortSignal) => harness.read(after, { signal })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:status="status" :initial-notifications :total="notifications.length" :read-newer="readNewer" />
    <template #footer>
      <output aria-live="polite">{{ status }}</output>
    </template>
  </InternalExample>
</template>
