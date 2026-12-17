<script setup lang="ts">
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import Example from '../sources/alert-dialog-pending.vue'

// The preview harness stands in for the save request and answers with the state it received.
const harness = createInternalPreviewHarness((reviewed: boolean) => reviewed, { settings: { delayMs: 700 } })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example :save-review="harness.read" />
  </InternalExample>
</template>
