<script setup lang="ts">
import { ref } from 'vue'
import Example from './SwitchFormExampleDemo.vue'
import source from './SwitchFormExampleDemo.vue?example-code&raw'

const submitted = ref<boolean | null>(null)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" :source="source" preview-inline-size="26rem">
    <Example v-model:submitted="submitted" />
    <template #footer><output><span v-if="submitted !== null">제출한 설정 {{ submitted ? "켜짐" : "꺼짐" }}</span></output></template>
  </InternalExample>
</template>
