<script setup lang="ts">
import type { RulerSpaceGeometry } from "@connextable/ui";
import { computed, ref } from "vue";
import { vueExampleCode } from "~/utils/vue-example-templates";

const projections = [{ value: "orthographic", label: "정투영" }, { value: "perspective", label: "원근 투영" }];
const viewpoints = [{ value: "diagonal", label: "비스듬히 보기" }, { value: "raised", label: "높은 위치에서 보기" }];
const projection = ref<string | null>("orthographic");
const viewpoint = ref<string | null>("diagonal");
const size = { x: 120, y: 80, z: 60 };
const unit = "mm";
const geometry = computed<RulerSpaceGeometry>(() => ({
  type: "space", size,
  azimuth: viewpoint.value === "raised" ? 120 : 35,
  elevation: viewpoint.value === "raised" ? 58 : 25,
  projection: projection.value === "perspective" ? "perspective" : "orthographic",
}));
const code = computed(() => vueExampleCode("UIRuler", {
  script: [
    `const size = { x: ${size.x}, y: ${size.y}, z: ${size.z} }`,
    `const camera = { azimuth: ${geometry.value.azimuth}, elevation: ${geometry.value.elevation} }`,
  ],
  attributes: {
    geometry: { expression: `{ type: 'space', size, ...camera, projection: '${geometry.value.projection}' }` },
    step: 10, majorEvery: 2, unit, label: "3차원 좌표 눈금",
  },
}));
</script>

<template>
  <PlaygroundExample id="ruler-space" title="3차원 좌표를 눈금으로 투영하기" :code="code"
    description="X축, Y축, Z축의 길이를 지정합니다. 시점이나 투영 방식을 바꾸면 화면에서 축과 눈금의 위치가 달라집니다.">
    <template #header>
      <UISelect v-model="projection" label="투영 방식" :options="projections" size="sm" :clearable="false" />
      <UISelect v-model="viewpoint" label="시점" :options="viewpoints" size="sm" :clearable="false" />
    </template>
    <UIRuler :geometry="geometry" :step="10" :major-every="2" :unit="unit" label="3차원 좌표 눈금" />
    <template #footer>
      <output>X {{ size.x }}, Y {{ size.y }}, Z {{ size.z }} ({{ unit }})</output>
    </template>
  </PlaygroundExample>
</template>
