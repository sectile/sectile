<script setup lang="ts">
import { ref } from 'vue'
import { createInternalLibraryTitles, internalLibraryColumns } from '~/data/internal-subjects'
import { createInternalFlatView } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-table-overflow.vue'

// Catalog records carry a subtitle after the title, so a narrow column has something to cut. The table reads local
// rows, so there is no request for the preview harness to slow down.
const subtitles = [
  '개발 시대의 유산과 도시 재생 사이에서',
  '1960년대부터 2020년대까지의 변천 과정',
  '현장 조사와 면담으로 다시 읽는 지역 공동체',
  '작은 도서관이 마을에 남긴 이야기',
  '세대와 계층을 넘어서는 주거 정책의 과제',
  '기록과 사진으로 되짚어 보는 하천 복원',
]
const longest = [...createInternalLibraryTitles()].sort((left, right) => right.title.length - left.title.length).slice(0, 6)
  .map((entry, index) => ({ ...entry, title: `${entry.title}: ${subtitles[index]}` }))
const { resolve, initialView } = createInternalFlatView(longest, internalLibraryColumns, {
  visible: ['title', 'author', 'branch'],
  access: { kind: 'page', page: 1, itemsPerPage: 6, cursor: null },
})

const options = [
  { value: 'none', label: '모두 한 줄로 줄임' },
  { value: 'title', label: '도서명만 줄바꿈' },
  { value: 'table', label: '표 전체 줄바꿈' },
] as const

const wrap = ref<'none' | 'title' | 'table'>('none')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalExampleControl v-slot="{ labelId }" label="긴 글">
        <UISelect v-model="wrap" :options="options" :aria-labelledby="labelId" size="sm" />
      </InternalExampleControl>
    </template>
    <div class="narrow-panel">
      <Example :source="resolve" :initial-view :wrap />
    </div>
    <template #footer>
      <output aria-live="polite">{{ options.find(option => option.value === wrap)?.label }}</output>
    </template>
  </InternalExample>
</template>

<style scoped>
/* A side panel is narrower than the table it holds, which is when a long value has to be cut or wrapped. */
.narrow-panel {
  inline-size: 100%;
  max-inline-size: 30rem;
  min-inline-size: 0;
}
</style>
