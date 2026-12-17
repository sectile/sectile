<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import ButtonAsyncSource from './ButtonAsyncSource.vue'
import source from './ButtonAsyncSource.vue?example-code&raw'

const harness = createInternalPreviewHarness((_title: string) => undefined, { settings: { delayMs: 1500 } })
harness.failNext()
const saved = ref('')
</script>

<template>
  <InternalExample
    id="button-async"
    title="비동기 요청과 재시도"
    description="예제에서는 첫 저장이 실패합니다. 입력한 제목을 유지한 채 다시 저장할 수 있습니다. 복사한 코드에는 `saveDraft`를 연결합니다."
    :source="source"
    preview-inline-size="22rem"
  >
    <ButtonAsyncSource v-model:saved="saved" :save-draft="harness.read" />
    <template #footer><output>저장한 초안 <strong>{{ saved || "없음" }}</strong></output></template>
  </InternalExample>
</template>
