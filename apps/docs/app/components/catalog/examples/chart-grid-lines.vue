<script setup lang="ts">
import type { Chart } from '@sectile/opus'
import { ref, shallowRef } from 'vue'
import Example from '../sources/chart-grid-lines.vue'

const projection = shallowRef<ExampleResult['projection']>()

type ExampleResult = Pick<Parameters<NonNullable<InstanceType<typeof Chart>['$slots']['default']>>[0], 'projection'>

const vertical = ref(true)

const horizontal = ref(true)

const dense = ref(false)

defineOptions({ inheritAttrs: false })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
        <UISwitch v-model="vertical" variant="outline" size="sm" label="세로 보조선" />
        <UISwitch v-model="horizontal" variant="outline" size="sm" label="가로 보조선" />
        <UISwitch v-model="dense" variant="outline" size="sm" label="촘촘한 눈금" />
      </template>
    <Example :vertical :horizontal :dense v-model:projection="projection" />
    <template #footer>
        <output v-if="projection?.layout">
          세로 {{ vertical ? "켜짐" : "꺼짐" }}, 가로 {{ horizontal ? "켜짐" : "꺼짐" }},
          축마다 눈금 {{ projection.layout.axes[0]?.ticks.length }}개
        </output>
      </template>
  </InternalExample>
</template>
