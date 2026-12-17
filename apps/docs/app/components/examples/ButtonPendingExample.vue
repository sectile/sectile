<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import Example from './ButtonPendingExampleDemo.vue'
import source from './ButtonPendingExampleDemo.vue?example-code&raw'

const harness = createInternalPreviewHarness((_title: string) => undefined, { settings: { delayMs: 1200 } })

const completed = ref(0)

const saved = ref('')
</script>

<template>
  <InternalExample id="button-pending" title="요청 중 중복 실행 방지" description="초안 제목을 입력해 저장합니다. 저장이 진행되는 동안 `loading`을 켜서 같은 요청이 반복되지 않게 합니다. 복사한 코드에는 `saveDraft`를 연결합니다." :source="source" preview-inline-size="22rem">
    <Example v-model:saved="saved" v-model:completed="completed" :save-draft="harness.read" />
    <template #footer>
      <output>{{ saved ? `저장한 초안 ${saved} (완료 요청 ${completed}건)` : "저장 전" }}</output>
    </template>
  </InternalExample>
</template>
