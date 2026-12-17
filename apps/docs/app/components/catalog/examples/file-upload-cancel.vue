<script setup lang="ts">
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import Example from '../sources/file-upload-cancel.vue'

// A slow mock upload leaves time to cancel it; the harness stops waiting when the request's signal aborts.
const harness = createInternalPreviewHarness((file: File) => file.name, { settings: { delayMs: 5000 } })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example :send="harness.read" />
  </InternalExample>
</template>
