<script setup lang="ts">
import type { Chart } from '@sectile/opus'
import { shallowRef } from 'vue'
import Example from '../sources/chart-external-controls.vue'

const state = shallowRef<ExampleResult['state']>()

type ExampleResult = Pick<Parameters<NonNullable<InstanceType<typeof Chart>['$slots']['default']>>[0], 'state'>

const formatDate = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', timeZone: 'UTC' })

defineOptions({ inheritAttrs: false })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:state="state" />
    <template #footer>
        <output>
          <template v-for="{ axisID, visible } in state?.view?.axes" :key="axisID">
            <span v-if="axisID === 'date' && visible.kind === 'continuous'">
              표시 범위 {{ formatDate.formatRange(visible.minimum, visible.maximum) }}
            </span>
          </template>
        </output>
      </template>
  </InternalExample>
</template>
