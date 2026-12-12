<script setup lang="ts">
import { createInternalLibraryTitles, internalLibraryColumns } from '~/data/internal-subjects'
import { createInternalFlatView } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-table-rtl.vue'

const { resolve, initialView } = createInternalFlatView(createInternalLibraryTitles(), internalLibraryColumns, {
  visible: ['title', 'author', 'publishedYear'],
  access: { kind: 'page', page: 1, itemsPerPage: 6, cursor: null },
})
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example :source="resolve" :initial-view />
    <template #footer><output>첫 열인 도서명이 오른쪽에 놓이고, 정렬 버튼이 제목 글자의 방향을 따릅니다</output></template>
  </InternalExample>
</template>
