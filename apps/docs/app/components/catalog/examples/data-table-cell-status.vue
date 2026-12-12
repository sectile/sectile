<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/data-table-cell-status.vue'

const measured = ref(0)

// 검색 서비스는 첫 요청에서만 실패합니다.
let searchFailed = false
async function readLatency(serviceID: string): Promise<number> {
  await new Promise<void>(resolve => setTimeout(resolve, serviceID === 'billing' ? 1200 : 600))
  if (serviceID === 'search' && !searchFailed) {
    searchFailed = true
    throw new Error('응답하지 않습니다.')
  }
  return { docs: 38, search: 112, billing: 74 }[serviceID] ?? 0
}
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:measured="measured" :read-latency="readLatency" />
    <template #footer>
      <output aria-live="polite">측정을 마친 서비스 {{ measured }}개</output>
    </template>
  </InternalExample>
</template>
