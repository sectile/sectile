<script setup lang="ts">
import { ref } from 'vue'
import Example, { formatValue } from '../sources/multi-thumb-slider-labels.vue'

const values = ref<readonly string[]>(['120000', '340000'])
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:values="values" />
    <template #footer><output>상품 가격 범위 <strong>{{ values.map(formatValue).join(' – ') }}</strong></output></template>
  </InternalExample>
</template>
