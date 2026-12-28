<script setup lang="ts">
import { ref } from 'vue'
import Example, { sampleCount, format } from '../sources/chart-large-series.vue'

const drawnPoints = ref(0)

defineOptions({ inheritAttrs: false })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:drawn-points="drawnPoints" />
    <template #footer>
      <output v-if="drawnPoints" aria-live="off">
        전체 {{ format.format(sampleCount) }}개 중 실제로 그린 점 {{ format.format(drawnPoints) }}개
      </output>
    </template>
  </InternalExample>
</template>
