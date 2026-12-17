<script setup lang="ts">
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import ToastDemo from '../sources/toast-update.vue'

// The preview harness owns the latency and the failure; the first request fails once so the retry shows.
const harness = createInternalPreviewHarness<void, readonly { channel: string; count: number }[]>(
  () => [{ channel: '온라인', count: 96 }, { channel: '매장', count: 32 }],
  { settings: { delayMs: 900 } },
)
harness.failNext()

const createReport = (signal: AbortSignal) => harness.read(undefined, { signal })
</script>

<template>
  <ToastDemo :create-report="createReport" />
</template>
