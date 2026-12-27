<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/multi-thumb-slider-gap.vue'

const values = ref<readonly string[]>(['120', '340'])
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:values="values" />
    <template #footer><output>가격 범위 <strong>{{ values.join(' – ') }}</strong></output></template>
  </InternalExample>
</template>
