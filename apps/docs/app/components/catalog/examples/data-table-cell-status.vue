<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import Example from '../sources/data-table-cell-status.vue'

const measured = ref(0)
const failed = ref(0)

const availableCounts: Readonly<Record<string, number>> = { central: 412, dongbaek: 138, hanbit: 96, soopsol: 74, mulbit: 121, saemal: 58 }

// The harness answers each branch's count like a server; the first request fails once so a cell can show its retry.
// The failure is armed here and not in the initial settings, so "설정 초기화" returns to normal answers.
const harness = createInternalPreviewHarness<string, number>(libraryID => availableCounts[libraryID] ?? 0, { settings: { delayMs: 600 }, empty: () => 0 })
harness.failNext()
const readAvailable = (libraryID: string) => harness.read(libraryID)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:measured="measured" v-model:failed="failed" :read-available="readAvailable" />
    <template #footer>
      <output aria-live="polite">집계를 마친 도서관 {{ measured }}곳, 집계하지 못한 도서관 {{ failed }}곳, 집계 중인 도서관 {{ harness.counts.active }}곳</output>
    </template>
  </InternalExample>
</template>
