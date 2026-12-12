<script setup lang="ts">
import { ref } from 'vue'
import { createInternalLibraryTitles } from '~/data/internal-subjects'
import { internalLeafRows } from '~/utils/internal-preview-harness'
import Example from '../sources/data-table-batch-action.vue'

const rows = internalLeafRows(createInternalLibraryTitles(6))
const removedIDs = defineModel<readonly string[]>('removedIDs', { default: () => [] })
const selectedCount = ref(0)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:removed-i-ds="removedIDs" v-model:selected-count="selectedCount" :rows />
    <template #footer><output aria-live="polite">{{ selectedCount }}권 선택, {{ removedIDs.length }}권 이관</output></template>
  </InternalExample>
</template>
