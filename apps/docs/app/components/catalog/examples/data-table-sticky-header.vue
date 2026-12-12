<script setup lang="ts">
import { createInternalLibraryTitles } from '~/data/internal-subjects'
import { internalLeafRows } from '~/utils/internal-preview-harness'
import Example from '../sources/data-table-sticky-header.vue'

const rows = internalLeafRows(createInternalLibraryTitles(24))
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example :rows />
    <template #footer><output>도서 {{ rows.length }}권 중 일부만 보이도록 표 높이를 제한했습니다</output></template>
  </InternalExample>
</template>
