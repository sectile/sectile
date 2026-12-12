<script setup lang="ts">
import { ref } from 'vue'
import { createInternalLibraryTitles, internalLibraryColumns } from '~/data/internal-subjects'
import { createInternalFlatView } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-table-search.vue'

const titles = createInternalLibraryTitles()
const { resolve, initialView } = createInternalFlatView(titles, internalLibraryColumns, {
  visible: ['callNumber', 'title', 'author', 'category'],
  access: { kind: 'page', page: 1, itemsPerPage: 8, cursor: null },
})

const search = ref('')
const enabled = ref(true)
const matching = ref<number>()
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIInput v-model="search" type="search" label="도서 검색" size="sm" placeholder="도서명이나 저자" />
      <UISwitch v-model="enabled" label="검색 적용" size="sm" variant="outline" />
    </template>
    <Example v-model:matching="matching" :source="resolve" :initial-view :search :enabled />
    <template #footer>
      <output aria-live="polite">{{ matching === undefined ? '' : search.trim() && enabled ? `${titles.length.toLocaleString('ko-KR')}권 중 ${matching.toLocaleString('ko-KR')}권이 검색어와 맞습니다` : `${titles.length.toLocaleString('ko-KR')}권 모두 표시합니다` }}</output>
    </template>
  </InternalExample>
</template>
