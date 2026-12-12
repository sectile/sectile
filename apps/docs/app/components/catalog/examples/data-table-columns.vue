<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { createInternalLibraryTitles, internalLibraryColumns } from '~/data/internal-subjects'
import { createInternalFlatView } from '~/utils/internal-subject-resolver'
import Example, { columns } from '../sources/data-table-columns.vue'

// Every column the list offers is a column of the table; the first six start visible.
const { resolve, initialView } = createInternalFlatView(createInternalLibraryTitles(), internalLibraryColumns, {
  visible: ['callNumber', 'title', 'author', 'category', 'status', 'loanCount'],
  access: { kind: 'page', page: 1, itemsPerPage: 8, cursor: null },
})

const example = useTemplateRef('example')
const visibleCount = defineModel<number>('visibleCount', { default: 6 })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UITabularColumnVisibility v-if="example?.table" :controller="example.table" :columns />
    </template>
    <Example ref="example" v-model:visible-count="visibleCount" :source="resolve" :initial-view />
    <template #footer><output aria-live="polite">{{ columns.length }}개 열 중 {{ visibleCount }}개 표시</output></template>
  </InternalExample>
</template>
