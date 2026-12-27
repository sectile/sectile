<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/slider-outline.vue'

const filter = ref<string | null>('film')
const strength = ref('60')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:filter="filter" v-model:strength="strength" />
    <template #footer><output>필터 세기 <strong>{{ strength }}%</strong></output></template>
  </InternalExample>
</template>
