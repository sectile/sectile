<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import FeedDemo from '../sources/feed-earlier.vue'

const history = [
  { id: 'opened', title: '배송지 정정 문의 접수', actor: '고객', time: '09:12', detail: '주문을 완료한 뒤 배송 주소의 동과 호수가 이전 주소로 표시된 것을 확인했습니다.' },
  { id: 'assigned', title: '배송 상담팀 배정', actor: '고객센터', time: '09:15', detail: '택배사로 송장을 전달하기 전에 주소를 변경할 수 있는지 확인을 요청했습니다.' },
  { id: 'held', title: '출고 잠시 보류', actor: '물류팀', time: '09:19', detail: '상품은 포장 중입니다. 주소가 확인되면 기존 송장을 취소하고 다시 발급합니다.' },
  { id: 'verified', title: '새 주소 확인', actor: '고객', time: '09:31', detail: '고객이 계정에서 수정된 배송 정보를 확인하고 출고에 동의했습니다.' },
  { id: 'updated', title: '송장 재발급', actor: '물류팀', time: '09:42', detail: '수정된 배송지로 송장을 발급하고 상품을 집화 대기 상태로 전환했습니다.' },
  { id: 'contacted', title: '변경 결과를 고객에게 안내', actor: '박유진', time: '09:47', detail: '새 배송 조회 링크와 오늘 오후 집화 예정 시간을 안내했습니다.' },
  { id: 'closed', title: '배송지 정정 완료', actor: '박유진', time: '09:54', detail: '고객이 변경된 주소를 확인했습니다. 이후 배송은 새 송장 번호로 추적할 수 있습니다.' },
]
const initialHistory = history.slice(4)

// The preview harness owns the latency and the failure; the first request fails once so the retry shows.
const harness = createInternalPreviewHarness<string | null, typeof history>(
  before => {
    const offset = before === null ? history.length : history.findIndex(event => event.id === before)
    return offset <= 0 ? [] : history.slice(Math.max(0, offset - 2), offset)
  },
  { settings: { delayMs: 600 }, empty: () => [] },
)
harness.failNext()

const readEarlier = (before: string | null, signal: AbortSignal) => harness.read(before, { signal })

const failed = ref(false)
const status = ref('')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <FeedDemo v-model:failed="failed" v-model:status="status" :initial-history="initialHistory" :total="history.length" :read-earlier="readEarlier" />
    <template #footer>
      <output aria-live="polite">{{ status }}</output>
    </template>
  </InternalExample>
</template>
