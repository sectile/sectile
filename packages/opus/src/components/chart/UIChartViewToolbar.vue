<script setup lang="ts">
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Minus, Plus, RotateCcw } from "@lucide/vue";
import { DEFAULT_CHART_PLOT_INSETS } from "@sectile/chart/layout";
import { ChartPanControl, ChartResetView, ChartViewControls, ChartZoomControl } from "@sectile/vue/chart";
import { computed, inject } from "vue";
import { useLabelLanguage } from "../shared/control.labels";
import { attributeVariants, defineRecipe } from "../shared/recipe.variants";
import { chartPointerNavigationKey } from "./chart.navigation";

const chartToolbarRecipe = defineRecipe({
  slots: { axes: { class: "ui-chart-view-toolbar__axes" } },
  variants: { orientation: attributeVariants("axes", ["data-orientation"], ["x", "y"]) },
});

type ViewAction = "backward" | "forward" | "zoomIn" | "zoomOut" | "reset";

const {
  axes,
  label,
  labels = {},
} = defineProps<{
  axes: readonly { id: string | number; label: string; orientation?: "x" | "y" }[];
  label?: string;
  labels?: Partial<Record<ViewAction, string>>;
}>();

const defaults = {
  ko: {
    label: "차트 조작",
    backward: "뒤로 이동",
    forward: "앞으로 이동",
    zoomIn: "확대",
    zoomOut: "축소",
    reset: "보기 초기화",
  },
  en: {
    label: "Chart controls",
    backward: "Pan backward",
    forward: "Pan forward",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    reset: "Reset view",
  },
};
const language = useLabelLanguage("en");
const defaultLabels = computed(() => defaults[language.value]);
const pointerNavigation = inject(chartPointerNavigationKey, undefined);

function isAxisOwned(axis: string | number) {
  return pointerNavigation?.value?.axes.includes(axis) === true;
}

function guardAxisClick(event: MouseEvent, axis: string | number) {
  if (!isAxisOwned(axis)) return;
  event.preventDefault();
  event.stopPropagation();
}

const panControls = {
  x: [
    { direction: "backward", icon: ChevronLeft },
    { direction: "forward", icon: ChevronRight },
  ],
  y: [
    { direction: "forward", icon: ChevronUp },
    { direction: "backward", icon: ChevronDown },
  ],
} as const;

const groups = computed(() => [
  { orientation: "x" as const, axes: axes.filter(axis => axis.orientation !== "y") },
  { orientation: "y" as const, axes: axes.filter(axis => axis.orientation === "y") },
].filter(group => group.axes.length));

const { top, right, bottom, left } = DEFAULT_CHART_PLOT_INSETS;
const insets = { "--ui-chart-view-insets": `${top}px ${right}px ${bottom}px ${left}px` };

function actionLabel(axis: string, action: ViewAction) {
  return `${axis} ${labels[action] ?? defaultLabels.value[action]}`;
}
</script>

<template>
  <div v-if="groups.length" class="ui-chart-view-toolbar" role="group" :aria-label="label ?? defaultLabels.label" :style="insets">
    <div v-for="group in groups" :key="group.orientation" v-bind="chartToolbarRecipe({ orientation: group.orientation }).axes">
      <ChartViewControls v-for="axis in group.axes" :key="axis.id" :axis="axis.id" :aria-label="axis.label" @click.capture="guardAxisClick($event, axis.id)">
        <ChartPanControl
          v-for="{ direction, icon } in panControls[group.orientation]"
          :key="direction"
          :direction="direction"
          :label="actionLabel(axis.label, direction)"
          :title="actionLabel(axis.label, direction)"
          :aria-disabled="isAxisOwned(axis.id) || undefined"
        >
          <component :is="icon" aria-hidden="true" />
        </ChartPanControl>
        <ChartZoomControl direction="in" :label="actionLabel(axis.label, 'zoomIn')" :title="actionLabel(axis.label, 'zoomIn')" :aria-disabled="isAxisOwned(axis.id) || undefined">
          <Plus aria-hidden="true" />
        </ChartZoomControl>
        <ChartZoomControl direction="out" :label="actionLabel(axis.label, 'zoomOut')" :title="actionLabel(axis.label, 'zoomOut')" :aria-disabled="isAxisOwned(axis.id) || undefined">
          <Minus aria-hidden="true" />
        </ChartZoomControl>
        <ChartResetView :label="actionLabel(axis.label, 'reset')" :title="actionLabel(axis.label, 'reset')" :aria-disabled="isAxisOwned(axis.id) || undefined">
          <RotateCcw aria-hidden="true" />
        </ChartResetView>
      </ChartViewControls>
    </div>
  </div>
</template>
