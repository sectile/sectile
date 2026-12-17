<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import Example from '../sources/dialog-async.vue'

const saved = ref('12월 5일에 지급 예정액을 확인해 주세요.')

// The preview harness stands in for the save request and answers with the message it received.
const harness = createInternalPreviewHarness((message: string) => message, { settings: { delayMs: 900 } })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:saved="saved" :save="harness.read" />
    <template #footer><output>정산팀 지급 예정 알림 {{ saved }}</output></template>
  </InternalExample>
</template>
