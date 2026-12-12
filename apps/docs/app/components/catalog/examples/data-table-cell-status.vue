<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import Example from '../sources/data-table-cell-status.vue'

const measured = ref(0)

const counts: Readonly<Record<string, number>> = { central: 412, baekdong: 138, hanbit: 96 }

// The harness answers each branch's count like a server; the first request fails once so a cell can show its retry.
const harness = createInternalPreviewHarness<string, number>(libraryID => counts[libraryID] ?? 0, { settings: { delayMs: 600, failure: 'next' }, empty: () => 0 })
const readLatency = (libraryID: string) => harness.read(libraryID)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:measured="measured" :read-latency="readLatency" />
    <template #footer>
      <output aria-live="polite">집계를 마친 도서관 {{ measured }}곳</output>
    </template>
  </InternalExample>
</template>
