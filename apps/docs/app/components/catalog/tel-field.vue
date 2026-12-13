<script setup lang="ts">
import { ref } from 'vue'
import Example from './sources/tel-field.vue'

const value = ref<string | null>(null)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" preview-inline-size="26rem">
    <Example v-model:value="value" />
    <template #footer><output>저장되는 값 <strong>{{ value ?? "없음" }}</strong></output></template>
  </InternalExample>
</template>
