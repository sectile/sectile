<script setup lang="ts">
import { ref } from 'vue'
import Example, { type RankedBook } from '../sources/data-table-live-ranking.vue'

const titles = ['새벽의 도서관', '골목길 지도 읽기', '바다를 건너는 새', '느리게 걷는 계절', '달빛 아래의 수학', '처음 배우는 제빵']

const updateCount = ref(0)
const ranking = ref<readonly RankedBook[]>(titles.map((title, index) => ({ id: title, title, loans: 220 - index * 12 })))

// Each press brings in a new count, like the next result of a service the page polls; the service answers ordered by loans.
function applyNewCount() {
  updateCount.value++
  ranking.value = ranking.value
    .map((book, index) => ({ ...book, loans: book.loans + ((index * 29 + updateCount.value * 31) % 83) }))
    .sort((a, b) => b.loans - a.loans)
}
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" @click="applyNewCount">새 대출 집계 반영</UIButton>
    </template>
    <Example :ranking />
    <template #footer><output aria-live="polite">대출 집계 {{ updateCount }}회 반영</output></template>
  </InternalExample>
</template>
