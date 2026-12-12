<script setup lang="ts">
import { ref } from 'vue'
import { createInternalLibraryTitles, internalLibraryColumns } from '~/data/internal-subjects'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import { createInternalFlatView, internalEmptyView } from '~/utils/internal-subject-resolver'
import Example, { scopeLabels, type ExportReport } from '../sources/data-table-export.vue'

const { resolve, initialView } = createInternalFlatView(createInternalLibraryTitles(60), internalLibraryColumns, {
  // An export writes the visible columns in table order; their labels are the header of the file.
  visible: ['title', 'author', 'category', 'publishedYear'],
  access: { kind: 'page', page: 1, itemsPerPage: 6, cursor: null },
})

// An all-matching export reads the source window by window, so the harness delays and can fail it as well.
const harness = createInternalPreviewHarness(resolve, { settings: { delayMs: 600 }, empty: internalEmptyView })
const report = ref<ExportReport>()
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:report="report" :source="harness.read" :initial-view />
    <template #footer>
      <output aria-live="polite">
        <template v-if="report?.fileName">{{ scopeLabels[report.scope] }} {{ report.rowCount }}행을 {{ report.fileName }} 파일로 내보냈습니다</template>
        <template v-else-if="report">{{ scopeLabels[report.scope] }}을 내보내지 못했습니다</template>
        <template v-else>내보내기 메뉴에서 범위를 고르세요</template>
      </output>
    </template>
  </InternalExample>
</template>
