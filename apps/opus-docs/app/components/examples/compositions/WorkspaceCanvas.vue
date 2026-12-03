<script setup lang="ts">
import type { MediaPointerAdmission, RulerView } from "@connextable/ui";
import { useTemplateRef } from "vue";

defineProps<{
  canvas: { width: number; height: number; unit: string; unitLabel: string; pixelsPerUnit: number; step: number };
  zoomLimits: { min: number; max: number };
  grid?: boolean;
  hideRulers?: boolean;
}>();

const view = defineModel<RulerView | null>("view", { required: true });
const ruler = useTemplateRef("ruler");

function admitPointer({ origin, pointerType, protectedOrigin }: MediaPointerAdmission) {
  return !protectedOrigin || pointerType === "touch" && Boolean(origin.closest("[data-object]"));
}

function fit() { ruler.value?.fit(); }
function zoomBy(percentagePoints: number) { ruler.value?.zoomBy(percentagePoints); }
defineExpose({ fit, zoomBy });
</script>

<template>
  <UIRuler ref="ruler" v-model:view="view" dir="ltr" label="시안 보기 영역" fill interactive :controls="false"
    :width="canvas.width" :height="canvas.height" :unit="canvas.unit" :pixels-per-unit="canvas.pixelsPerUnit"
    :x="{ step: canvas.step, label: `가로 눈금, ${canvas.unitLabel}` }"
    :y="{ step: canvas.step, label: `세로 눈금, ${canvas.unitLabel}` }"
    :zoom-limits="zoomLimits" :grid="grid" :show-rulers="!hideRulers" :admit-pointer="admitPointer">
    <slot />
  </UIRuler>
</template>
