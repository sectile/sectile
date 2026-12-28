<script setup lang="ts">
import { ref } from 'vue'
import { FileText } from '@lucide/vue'
import type { CommandPaletteItem, DataSource } from '@sectile/opus'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import Example from '../sources/command-palette-retry.vue'

const summary = ref('')
type Report = CommandPaletteItem & { readonly summary: string }
const reports: readonly Report[] = [
  { id: 'november', label: '11월 정산 보고서', description: '온라인 스토어, 11월 30일 작성', icon: FileText, summary: '11월 정산 대상 주문 148건, 별도 확인 2건' },
  { id: 'october', label: '10월 정산 보고서', description: '온라인 스토어, 10월 31일 작성', icon: FileText, summary: '10월 정산 대상 주문 132건 지급 완료' },
  { id: 'shipping-log', label: '11월 출고 기록', description: '물류팀, 11월 30일 작성', icon: FileText, summary: '11월 배송 완료 624건, 지연 6건' },
]
const harness = createInternalPreviewHarness(
  (term: string) => reports.filter(report => report.label.includes(term)),
  { settings: { delayMs: 500 } },
)
// Until one search has failed, a search for `정산` fails and every other term answers, so the reader
// meets the retry on that term. A canceled `정산` search keeps the failure only until another term starts.
const reportsSource: DataSource<string, readonly Report[]> = {
  read(term, context) {
    harness.settings.failure = term === '정산' && harness.counts.failed === 0 ? 'next' : 'off'
    return harness.read(term, context)
  },
}
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:summary="summary" :reports-source="reportsSource" />
    <template #footer><output aria-label="보고서 요약">{{ summary }}</output></template>
  </InternalExample>
</template>
