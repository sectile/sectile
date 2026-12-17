<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/date-time-range-field-submit.vue'

const submitted = ref('')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" preview-inline-size="26rem">
    <Example v-model:submitted="submitted" />
    <template #footer><output><span v-if="submitted">제출한 범위 {{ submitted }}</span></output></template>
  </InternalExample>
</template>
