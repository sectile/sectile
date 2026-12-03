<script setup lang="ts">
import type { RulerAngleGeometry } from "@connextable/ui";
import { computed, ref } from "vue";
import { vueExampleCode } from "~/utils/vue-example-templates";

const ranges = [{ value: "half", label: "반원 (180°)" }, { value: "full", label: "원 전체 (360°)" }];
const directions = [{ value: "initial", label: "오른쪽 (0°)" }, { value: "rotated", label: "오른쪽 위 (45°)" }];
const range = ref<string | null>("half");
const direction = ref<string | null>("initial");
const geometry = computed<RulerAngleGeometry>(() => ({
  type: "angle", end: range.value === "full" ? 360 : 180, rotation: direction.value === "rotated" ? 45 : 0,
}));
const code = computed(() => vueExampleCode("UIRuler", {
  script: [],
  attributes: {
    geometry: { expression: `{ type: 'angle', end: ${geometry.value.end}${geometry.value.rotation ? `, rotation: ${geometry.value.rotation}` : ""} }` },
    step: 15, majorEvery: 2, label: "각도 눈금",
  },
}));
</script>

<template>
  <PlaygroundExample id="ruler-angle" title="원호에 각도 눈금 표시하기" :code="code"
    description="`geometry`의 `start`와 `end`로 표시할 각도를 정합니다. `rotation`을 바꾸면 0°가 가리키는 방향이 돌아갑니다.">
    <template #header>
      <UISelect v-model="range" label="각도 범위" :options="ranges" size="sm" :clearable="false" />
      <UISelect v-model="direction" label="0° 방향" :options="directions" size="sm" :clearable="false" />
    </template>
    <UIRuler :geometry="geometry" :step="15" :major-every="2" label="각도 눈금" />
    <template #footer>
      <output>0–{{ geometry.end }}, 기준 회전 {{ geometry.rotation }} (°)</output>
    </template>
  </PlaygroundExample>
</template>
