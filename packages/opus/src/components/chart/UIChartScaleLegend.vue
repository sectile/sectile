<script setup lang="ts">
import { computed, inject } from "vue";
import { chartMarkStyle, chartStylesKey } from "./chart.styles";

const props = defineProps<{ minimum: number; maximum: number; label: string; series?: string | number }>();
const styles = inject(chartStylesKey, undefined);
const fill = computed(() => chartMarkStyle(styles?.value.options, "cell", props.series)?.fill);
</script>

<template>
  <div class="ui-chart-scale-legend" role="group" :aria-label="label" :style="styles?.legend">
    <span>{{ label }}</span>
    <span>{{ minimum }}</span>
    <span class="ui-chart-scale-legend__ramp" :style="[styles?.legendSwatch, { background: fill }]" aria-hidden="true" />
    <span>{{ maximum }}</span>
  </div>
</template>
