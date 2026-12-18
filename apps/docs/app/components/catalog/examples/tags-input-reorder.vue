<script setup lang="ts">
import { shallowRef } from 'vue'
import Example from '../sources/tags-input-reorder.vue'

const stages = shallowRef<readonly string[]>(['기획', '디자인', '개발', '검수'])
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:stages="stages" />
    <template #footer><output>{{ stages.join(' → ') }}</output></template>
  </InternalExample>
</template>
