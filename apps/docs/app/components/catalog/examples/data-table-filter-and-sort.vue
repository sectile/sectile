<script setup lang="ts">
import { ref } from 'vue'
import { createInternalLibraryTitles, internalLibraryColumns } from '~/data/internal-subjects'
import { createInternalFlatView } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-table-filter-and-sort.vue'

const { resolve, initialView } = createInternalFlatView(createInternalLibraryTitles(), internalLibraryColumns, {
  visible: ['title', 'category', 'status', 'loanCount'],
  access: { kind: 'page', page: 1, itemsPerPage: 8, cursor: null },
})

const rowCount = ref<number>()
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:row-count="rowCount" :source="resolve" :initial-view />
    <template #footer>
      <output aria-live="polite"><template v-if="rowCount !== undefined">조건에 맞는 도서 {{ rowCount.toLocaleString('ko-KR') }}권</template></output>
    </template>
  </InternalExample>
</template>
