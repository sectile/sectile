<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import Example from '../sources/combobox-async-search.vue'

const cities = ['서울', '세종', '부산', '수원', '광주']
const status = ref<'loading' | 'ready' | 'empty' | 'failed'>('loading')
const statusLabels = { loading: '찾는 중', ready: '결과 표시', empty: '결과 없음', failed: '요청 실패' }

// The preview harness owns the latency, the failures and the empty answer; the example only reads its answer.
const harness = createInternalPreviewHarness<string, readonly string[]>(() => cities, { settings: { delayMs: 350 }, empty: () => [] })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:status="status" :load-cities="harness.read" />
    <template #footer>
      <!-- The combobox announces its own results, so the status changing on every keystroke stays silent. -->
      <output aria-live="off">상태 <strong>{{ statusLabels[status] }}</strong></output>
    </template>
  </InternalExample>
</template>
