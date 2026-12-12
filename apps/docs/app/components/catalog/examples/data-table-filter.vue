<script setup lang="ts">
import { ref } from 'vue'
import { createInternalLibraryTitles, internalLibraryColumns } from '~/data/internal-subjects'
import { createInternalFlatView } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-table-filter.vue'

const titles = createInternalLibraryTitles()
const { resolve, initialView } = createInternalFlatView(titles, internalLibraryColumns, {
  visible: ['callNumber', 'title', 'author', 'category'],
  access: { kind: 'page', page: 1, itemsPerPage: 8, cursor: null },
})

const matching = ref<number>()
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:matching="matching" :source="resolve" :initial-view />
    <template #footer>
      <output aria-live="polite">{{ matching === undefined ? '도서를 찾는 중입니다' : `도서명에 맞는 도서 ${matching.toLocaleString('ko-KR')}권` }}</output>
    </template>
  </InternalExample>
</template>
