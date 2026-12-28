<script setup lang="ts">
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import { internalStudioOpenings } from '~/utils/internal-studio-openings'
import Example from './sources/async-content.vue'

const harness = createInternalPreviewHarness((day: string) => internalStudioOpenings(day), { settings: { delayMs: 600 }, empty: () => [] })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" preview-inline-size="26rem">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example :read-classes="harness.read" />
  </InternalExample>
</template>
