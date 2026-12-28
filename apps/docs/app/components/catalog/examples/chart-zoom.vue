<script setup lang="ts">
import type { Chart } from '@sectile/opus'
import { ref, shallowRef } from 'vue'
import Example, { axes } from '../sources/chart-zoom.vue'

const state = shallowRef<ExampleResult['state']>()
const always = ref(false)

type ExampleResult = Pick<Parameters<NonNullable<InstanceType<typeof Chart>['$slots']['default']>>[0], 'state'>

defineOptions({ inheritAttrs: false })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="always" label="조작 버튼 항상 표시" size="sm" />
    </template>
    <Example v-model:state="state" :controls="always ? 'always' : 'auto'" />
    <template #footer>
        <output aria-live="off">
          <span v-for="({ axisID, visible }, index) in state?.view?.axes" :key="axisID">
            <template v-if="visible.kind === 'continuous'">
              {{ index ? ", " : "" }}{{ axes.find(axis => axis.id === axisID)?.label }}
              {{ visible.minimum.toFixed(0) }}–{{ visible.maximum.toFixed(0) }}
            </template>
          </span>
        </output>
      </template>
  </InternalExample>
</template>
