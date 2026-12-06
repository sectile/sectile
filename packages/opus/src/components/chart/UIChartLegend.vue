<script setup lang="ts">
import { inject } from "vue";
import { chartColorsKey, chartSwatch } from "./chart-colors";
import type { ChartID } from "./chart-data";
import { attributeVariants, defineRecipe } from "../recipe-variants";

const legendRecipe = defineRecipe({
  slots: { root: { class: "ui-chart-legend" } },
  variants: { align: attributeVariants("root", ["data-align"], ["start", "center"]) },
});

defineProps<{
  items?: readonly { id?: ChartID; label: string; value?: string | number; colorIndex?: number; color?: string }[];
  align?: "start" | "center";
  label?: string;
}>();
const colors = inject(chartColorsKey, undefined);
</script>

<template>
  <ul v-if="items?.length" v-bind="legendRecipe({ align }).root" :aria-label="label">
    <li v-for="(item, index) in items" :key="item.id ?? item.label">
      <span
        class="ui-chart-legend__swatch"
        :style="{ backgroundColor: item.color ?? chartSwatch(item.colorIndex ?? index, colors, item.id) }"
        aria-hidden="true"
      />
      <span>{{ item.label }}</span>
      <strong v-if="item.value !== undefined">{{ item.value }}</strong>
    </li>
  </ul>
</template>
