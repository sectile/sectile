<script setup lang="ts">
import { ref } from 'vue'
import Example from './sources/url-field.vue'

const result = ref('')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" preview-inline-size="26rem">
    <Example v-model:result="result" />
    <template #footer><output>프로필에 추가한 주소 <strong>{{ result || "추가 전" }}</strong></output></template>
  </InternalExample>
</template>
