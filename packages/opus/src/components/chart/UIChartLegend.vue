<script setup lang="ts">
import { inject } from "vue";
import { chartStylesKey, chartSwatch, type ChartMarkStyles } from "./chart-styles";
import type { ChartID } from "./chart-data";
import { attributeVariants, defineRecipe } from "../recipe-variants";

const legendRecipe = defineRecipe({
  slots: { root: { class: "ui-chart-legend" } },
  variants: { align: attributeVariants("root", ["data-align"], ["start", "center"]) },
});

defineProps<{
  items?: readonly { id?: ChartID; label: string; value?: string | number; colorIndex?: number; color?: string; series?: ChartID; mark?: keyof ChartMarkStyles }[];
  align?: "start" | "center";
  label?: string;
}>();
const styles = inject(chartStylesKey, undefined);
</script>

<template>
  <ul v-if="items?.length" v-bind="legendRecipe({ align }).root" :aria-label="label" :style="styles?.legend">
    <li v-for="(item, index) in items" :key="item.id ?? item.series ?? item.label">
      <span
        class="ui-chart-legend__swatch"
        :style="[styles?.legendSwatch, { backgroundColor: item.color ?? chartSwatch(item.colorIndex ?? index, styles, item.id, item.series, item.mark) }]"
        aria-hidden="true"
      />
      <span>{{ item.label }}</span>
      <strong v-if="item.value !== undefined" :style="{ color: styles?.legend.color }">{{ item.value }}</strong>
    </li>
  </ul>
</template>
