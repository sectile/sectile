<script setup lang="ts">
import { ref } from 'vue'
import Example from './SelectFormExampleDemo.vue'
import source from './SelectFormExampleDemo.vue?example-code&raw'

const submitted = ref('')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" :source="source" preview-inline-size="26rem">
    <Example v-model:submitted="submitted" />
    <template #footer><output><span v-if="submitted">제출한 값 <code>{{ submitted }}</code></span></output></template>
  </InternalExample>
</template>
