<script setup lang="ts">
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import Example from './TextFieldLateAnswerExampleDemo.vue'
import source from './TextFieldLateAnswerExampleDemo.vue?example-code&raw'

const harness = createInternalPreviewHarness((code: string) => code.replaceAll(' ', '').toUpperCase(), { settings: { delayMs: 400 } })
</script>

<template>
  <InternalExample
    id="text-field-late-answer"
    title="서버가 늦게 답하는 입력"
    description="입력한 글자는 바로 반영하고, 가장 최근 입력의 답이 오면 그 값으로 바꿉니다. 답이 올 때까지 값을 반영하지 않으면 그사이 입력한 글자가 사라집니다. 복사한 코드에는 `tidyCode`를 연결합니다."
    :source="source"
    preview-inline-size="26rem"
  >
    <Example :tidy-code="harness.read" />
  </InternalExample>
</template>
