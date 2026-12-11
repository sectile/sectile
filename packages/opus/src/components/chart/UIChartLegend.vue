<script setup lang="ts">
import { inject, onBeforeUnmount } from 'vue'
import { chartEmphasisKey } from './chart-emphasis'
import { chartStylesKey, chartSwatch, type ChartMarkStyles } from './chart.style'
import type { ChartID } from './chart-data'
import { attributeVariants, defineRecipe } from '../shared/recipe-variants'

const legendRecipe = defineRecipe({
  slots: { root: { class: 'opus-chart-legend' } },
  variants: { align: attributeVariants('root', ['data-align'], ['start', 'center']) },
})

defineProps<{
  items?: readonly { id?: ChartID; label: string; value?: string | number; colorIndex?: number; color?: string; series?: ChartID; mark?: keyof ChartMarkStyles }[]
  align?: 'start' | 'center'
  label?: string
}>()
const styles = inject(chartStylesKey, undefined)
const emphasis = inject(chartEmphasisKey, undefined)

function point(series: ChartID | undefined) {
  if (emphasis && series !== undefined) emphasis.series.value = series
}

function leave(series: ChartID | undefined) {
  if (emphasis && series !== undefined && emphasis.series.value === series) emphasis.series.value = undefined
}

onBeforeUnmount(() => {
  if (emphasis) emphasis.series.value = undefined
})
</script>

<template>
  <ul v-if="items?.length" v-bind="legendRecipe(align === undefined ? {} : { align }).root" :aria-label="label" :style="styles?.legend">
    <li
      v-for="(item, index) in items" :key="item.id ?? item.series ?? item.label"
      :data-receded="emphasis?.focus.value !== undefined && item.series !== undefined && item.series !== emphasis.focus.value || undefined"
      @pointerenter="point(item.series)"
      @pointerleave="leave(item.series)"
    >
      <span
        class="opus-chart-legend__swatch"
        :style="[styles?.legendSwatch, { backgroundColor: item.color ?? chartSwatch(item.colorIndex ?? index, styles, item.id, item.series, item.mark) }]"
        aria-hidden="true"
      />
      <span>{{ item.label }}</span>
      <strong v-if="item.value !== undefined" :style="{ color: styles?.legend.color }">{{ item.value }}</strong>
    </li>
  </ul>
</template>
