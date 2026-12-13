<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/password-field-confirm.vue'

const result = ref('')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" preview-inline-size="26rem">
    <Example v-model:result="result" />
    <template #footer><output>{{ result || "제출 전" }}</output></template>
  </InternalExample>
</template>
