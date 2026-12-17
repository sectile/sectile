<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import Example from './FormSubmitStateExampleDemo.vue'
import source from './FormSubmitStateExampleDemo.vue?example-code&raw'

const harness = createInternalPreviewHarness((_request: void) => undefined, { settings: { delayMs: 900 } })

const succeeded = ref(false)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" :source="source">
    <Example v-model:succeeded="succeeded" :save="options => harness.read(undefined, options)" />
    <template #footer><output>{{ succeeded ? "저장했습니다." : "" }}</output></template>
  </InternalExample>
</template>
