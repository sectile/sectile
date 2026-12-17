<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/range-calendar-inputs.vue'

const submitted = ref('')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" preview-inline-size="22rem">
    <Example v-model:submitted="submitted" />
    <template #footer><output><span v-if="submitted">{{ submitted }}</span></output></template>
  </InternalExample>
</template>
