<script setup lang="ts">
import { ref } from 'vue'
import Example, { rows, columns } from '../sources/virtualizer-worksheet.vue'

const current = ref('')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:current="current" />
    <template #footer><output>{{ current ? `${current} 선택됨` : `${rows}행 × ${columns}열` }}</output></template>
  </InternalExample>
</template>
