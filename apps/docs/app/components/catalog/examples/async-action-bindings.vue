<script setup lang="ts">
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import App from './async-action-bindings/App.vue'
import sources from './async-action-bindings/App.vue?example-files&raw'

const harness = createInternalPreviewHarness((_title: string) => undefined, { settings: { delayMs: 900 } })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" :sources="sources">
    <App :save-title="harness.read" />
  </InternalExample>
</template>
