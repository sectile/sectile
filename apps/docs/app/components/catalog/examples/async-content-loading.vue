<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import { internalStudioOpenings } from '~/utils/internal-studio-openings'
import Example from '../sources/async-content-loading.vue'

const harness = createInternalPreviewHarness((day: string) => internalStudioOpenings(day), { settings: { delayMs: 2000 }, empty: () => [] })
const visit = ref(0)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" preview-inline-size="26rem">
    <template #header>
      <UIButton size="sm" variant="outline" @click="visit += 1">처음부터 다시 보기</UIButton>
    </template>
    <Example :key="visit" :read-classes="harness.read" />
  </InternalExample>
</template>
