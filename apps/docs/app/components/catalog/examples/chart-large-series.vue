<script setup lang="ts">
import type { Chart } from '@sectile/opus'
import { shallowRef } from 'vue'
import Example, { sampleCount, format } from '../sources/chart-large-series.vue'

const projection = shallowRef<ExampleResult['projection']>()

type ExampleResult = Pick<Parameters<NonNullable<InstanceType<typeof Chart>['$slots']['default']>>[0], 'projection'>

defineOptions({ inheritAttrs: false })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:projection="projection" />
    <template #footer>
        <output v-if="projection" aria-live="off">
          전체 {{ format.format(sampleCount) }}개 중 실제로 그린 점 {{ format.format(projection.diagnostics.emittedPrimitives) }}개
        </output>
      </template>
  </InternalExample>
</template>
