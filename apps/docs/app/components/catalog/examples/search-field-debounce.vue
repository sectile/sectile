<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import Example from '../sources/search-field-debounce.vue'

const stations = [
  '서울역', '서울대입구역', '서울숲역', '서초역', '선릉역', '성수역', '신촌역',
  '사당역', '시청역', '신도림역', '삼성역', '상봉역',
]

const status = ref<'idle' | 'loading' | 'ready' | 'empty' | 'failed'>('idle')

const reason = ref('')

const reasons: Readonly<Record<string, string>> = { enter: 'Enter', debounce: '입력 멈춤', clear: '지우기' }

const statusLabels = {
  idle: '검색 전',
  loading: '찾는 중',
  ready: '결과를 표시함',
  empty: '결과 없음',
  failed: '요청 실패',
}

// The preview harness owns the latency, the failures and the empty answer; the example only reads its answer.
const harness = createInternalPreviewHarness<string, readonly string[]>(
  query => stations.filter(station => station.includes(query)),
  { settings: { delayMs: 600 }, empty: () => [] },
)

const find = (query: string, { signal }: { signal: AbortSignal }) => harness.read(query, { signal })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" preview-inline-size="26rem">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:status="status" v-model:reason="reason" :find />
    <template #footer>
      <output aria-live="polite">
        상태 <strong>{{ statusLabels[status] }}</strong>, 마지막 검색 계기 <strong>{{ reasons[reason] ?? "없음" }}</strong>
      </output>
    </template>
  </InternalExample>
</template>
