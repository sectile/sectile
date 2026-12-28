<script setup lang="ts">
import { ChartPlot, useChartContext } from '@sectile/vue/chart'
import { computed } from 'vue'
import { chartAxisTitle } from './chart-axis-text'

const { controls = 'auto' } = defineProps<{
  /**
   * When the `controls` slot shows: on pointer hover and keyboard focus for fine pointers and
   * always for touch (`auto`), or always. Gesture navigation requires view controls, so they cannot be hidden.
   */
  controls?: 'auto' | 'always'
}>()

const { controller, snapshot } = useChartContext()
const definition = computed(() => snapshot.value ? controller.value?.getDefinition() : undefined)
const titles = computed(() => {
  const axes = definition.value?.axes ?? []
  const title = (side: 'x' | 'left' | 'right') => axes
    .filter(axis => (axis.orientation === 'x' ? 'x' : axis.side ?? 'left') === side)
    .map(axis => chartAxisTitle(axis.label, axis.unit))
    .filter(Boolean)
    .join(' / ')
  return { x: title('x'), left: title('left'), right: title('right') }
})
</script>

<template>
  <ChartPlot class="opus-chart-plot">
    <div v-if="titles.right" class="opus-chart-plot__titles">
      <span v-if="titles.left" class="opus-chart-plot__title">{{ titles.left }}</span>
      <span class="opus-chart-plot__title opus-chart-plot__title--right">{{ titles.right }}</span>
    </div>
    <div v-else-if="titles.left" class="opus-chart-plot__title">{{ titles.left }}</div>
    <div class="opus-chart-plot__stage">
      <slot />
      <div v-if="$slots['controls']" class="opus-chart-plot__controls" :data-visibility="controls">
        <slot name="controls" />
      </div>
    </div>
    <div v-if="titles.x" class="opus-chart-plot__title opus-chart-plot__title--x">{{ titles.x }}</div>
  </ChartPlot>
</template>
