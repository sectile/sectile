<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/data-table-batch-action.vue'

const removedIDs = defineModel<readonly string[]>('removedIDs', { default: () => [] })
const selectedCount = ref(0)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:removed-i-ds="removedIDs" v-model:selected-count="selectedCount" />
    <template #footer><output aria-live="polite">{{ selectedCount }}권 선택, {{ removedIDs.length }}권 이관</output></template>
  </InternalExample>
</template>
