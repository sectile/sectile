<script setup lang="ts">
import { computed, inject } from 'vue'
import { useChartFormats } from './chart-format'
import { chartMarkStyle, chartStylesKey } from './chart.style'

const props = defineProps<{ minimum: number; maximum: number; label: string; series?: string | number }>()
const styles = inject(chartStylesKey, undefined)
const formats = useChartFormats()
const format = computed(() => formats.value.number('exact'))
const fill = computed(() => chartMarkStyle(styles?.value.options, 'cell', props.series)?.fill)
</script>

<template>
  <div class="opus-chart-scale-legend" role="group" :aria-label="label" :style="styles?.legend">
    <span>{{ label }}</span>
    <span>{{ format.format(minimum) }}</span>
    <span class="opus-chart-scale-legend__ramp" :style="[styles?.legendSwatch, { background: fill }]" aria-hidden="true" />
    <span>{{ format.format(maximum) }}</span>
  </div>
</template>
