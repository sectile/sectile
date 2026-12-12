<script setup lang="ts">
import { ref } from 'vue'
import { createInternalLibraryTitles, internalLibraryColumns } from '~/data/internal-subjects'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import { createInternalFlatView, internalEmptyView } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-table-reload.vue'

const { resolve } = createInternalFlatView(createInternalLibraryTitles(), internalLibraryColumns, { visible: ['title', 'author', 'status'] })

// The harness is the library's server: it can be slow, fail or find no title.
const harness = createInternalPreviewHarness(resolve, { settings: { delayMs: 600 }, empty: internalEmptyView })
const loaded = ref(false)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:loaded="loaded" :source="harness.read" />
    <template #footer>
      <output aria-live="polite">{{ loaded ? '신착 도서를 불러왔습니다' : '표를 불러오는 중' }}</output>
    </template>
  </InternalExample>
</template>
