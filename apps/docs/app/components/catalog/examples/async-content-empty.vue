<script setup lang="ts">
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import { internalStudioOpenings } from '~/utils/internal-studio-openings'
import Example from '../sources/async-content-empty.vue'

const harness = createInternalPreviewHarness((day: string) => internalStudioOpenings(day, '17:30'), { settings: { delayMs: 400 }, empty: () => [] })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" preview-inline-size="26rem">
    <Example :read-classes="harness.read" />
  </InternalExample>
</template>
