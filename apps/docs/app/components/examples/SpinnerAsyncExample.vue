<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import Example from './SpinnerAsyncExampleDemo.vue'
import source from './SpinnerAsyncExampleDemo.vue?example-code&raw'

const revisions = [
  ['검토 요청 승인', '배포 일정 공유'],
  ['배포 일정 공유', '검토 요청 접수'],
] as const
let revision = 0
const harness = createInternalPreviewHarness(() => revisions[revision++ % revisions.length]!, { settings: { delayMs: 1200 } })
const loadActivity = () => harness.read(undefined)

const refreshed = ref(false)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" :source="source" preview-inline-size="24rem">
    <Example v-model:refreshed="refreshed" :load-activity />
    <template #footer><output>{{ refreshed ? "목록을 갱신했습니다." : "갱신 전" }}</output></template>
  </InternalExample>
</template>
