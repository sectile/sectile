<script setup lang="ts">
import { ref } from 'vue'
import Example from './CheckboxFormExampleDemo.vue'
import source from './CheckboxFormExampleDemo.vue?example-code&raw'

const submitted = ref<string | null>(null)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" :source="source" preview-inline-size="26rem">
    <Example v-model:submitted="submitted" />
    <template #footer><output><span v-if="submitted !== null">제출한 값 {{ submitted }}</span></output></template>
  </InternalExample>
</template>
