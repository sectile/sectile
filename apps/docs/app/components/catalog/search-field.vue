<script setup lang="ts">
import { ref } from 'vue'
import Example from './sources/search-field.vue'

type Search = { query: string; reason: 'enter' | 'debounce' | 'clear' }

const search = ref<Search | null>(null)

const reasons = { enter: 'Enter', debounce: '입력 멈춤', clear: '지우기' }
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" preview-inline-size="26rem">
    <Example v-model:search="search" />
    <template #footer>
      <output aria-live="polite">
        <template v-if="search">검색어 <strong>{{ search.query || "비어 있음" }}</strong>, 계기 <strong>{{ reasons[search.reason] }}</strong></template>
        <template v-else>검색 전</template>
      </output>
    </template>
  </InternalExample>
</template>
