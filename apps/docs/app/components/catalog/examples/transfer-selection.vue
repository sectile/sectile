<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/transfer-selection.vue'

const sourceValue = ref<readonly string[]>([])
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:source-value="sourceValue" />
    <template #footer>
      <output>{{ sourceValue.length ? `이동할 채널 ${sourceValue.join(", ")}` : "선택한 이동 항목 없음" }}</output>
    </template>
  </InternalExample>
</template>
