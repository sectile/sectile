<script setup lang="ts">
import { ref } from 'vue'
import { createInternalLibraryTitles, internalLibraryColumns } from '~/data/internal-subjects'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import { createInternalFlatView, internalEmptyView } from '~/utils/internal-subject-resolver'
import Example, { statusLabels, type TableStatus } from '../sources/data-table-states.vue'

const { resolve } = createInternalFlatView(createInternalLibraryTitles(), internalLibraryColumns, { visible: ['title', 'author', 'status'] })

// The harness is the library's server. Choose a 2 or 6 second response time to outlast the table's 1.5 second timeout.
const harness = createInternalPreviewHarness(resolve, { settings: { delayMs: 600 }, empty: internalEmptyView })
const status = ref<TableStatus>('not-loaded')
const error = ref('')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:status="status" v-model:error="error" :source="harness.read" />
    <template #footer>
      <output data-example-status :data-status="status">
        {{ statusLabels[status] }}<template v-if="error && (status === 'error-initial' || status === 'error-refetch')"> ({{ error }})</template>
      </output>
    </template>
  </InternalExample>
</template>
