<script setup lang="ts">
import type { CanvasViewportRulers, CanvasViewportView, MediaPointerAdmission } from "@connextable/ui";
import { computed, useTemplateRef } from "vue";

const props = defineProps<{
  canvas: { width: number; height: number; unit: string; pixelsPerUnit: number; step: number };
  zoomLimits: { min: number; max: number };
  grid?: boolean;
  hideRulers?: boolean;
}>();

const view = defineModel<CanvasViewportView | null>("view", { required: true });
const viewport = useTemplateRef("viewport");
const rulers = computed<CanvasViewportRulers>(() => ({
  visible: !props.hideRulers,
  unit: props.canvas.unit,
  x: { step: props.canvas.step, label: "가로 눈금" },
  y: { step: props.canvas.step, label: "세로 눈금" },
}));

function admitPointer({ origin, pointerType, protectedOrigin }: MediaPointerAdmission) {
  return !protectedOrigin || pointerType === "touch" && Boolean(origin.closest("[data-object]"));
}

function fit() { viewport.value?.fit(); }
function zoomBy(percentagePoints: number) { viewport.value?.zoomBy(percentagePoints); }
defineExpose({ fit, zoomBy });
</script>

<template>
  <UICanvasViewport ref="viewport" v-model:view="view" dir="ltr" label="시안 보기 영역" fill :controls="false"
    :width="canvas.width" :height="canvas.height" :pixels-per-unit="canvas.pixelsPerUnit"
    :zoom-limits="zoomLimits" :grid="grid" :rulers="rulers" :admit-pointer="admitPointer">
    <slot />
  </UICanvasViewport>
</template>
