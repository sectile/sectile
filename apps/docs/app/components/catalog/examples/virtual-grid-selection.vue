<script setup lang="ts">
import { ref } from 'vue'
import Example, { binOf } from '../sources/virtual-grid-selection.vue'

const selected = ref(12)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:selected="selected" />
    <template #footer>
      <output aria-live="polite">선택한 보관함 {{ binOf(selected).code }} ({{ binOf(selected).part }})</output>
    </template>
  </InternalExample>
</template>
