<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/data-table-live-ranking.vue'

const updateCount = ref(0)
const updateRequest = ref(0)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" @click="updateRequest++">새 대출 집계 반영</UIButton>
    </template>
    <Example v-model:update-count="updateCount" :update-request />
    <template #footer><output aria-live="polite">대출 집계 {{ updateCount }}회 반영</output></template>
  </InternalExample>
</template>
