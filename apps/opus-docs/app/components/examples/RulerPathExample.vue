<script setup lang="ts">
import type { RulerPathGeometry } from "@connextable/ui";
import { computed, ref } from "vue";
import { vueExampleCode } from "~/utils/vue-example-templates";

const cuts = [{ value: "arch", label: "둥근 모서리" }, { value: "curved", label: "물결 모서리" }];
const cut = ref<string | null>("arch");
const calibrated = ref(true);
const calibratedLength = 120;
const calibratedUnit = "mm";
const unit = computed(() => calibrated.value ? calibratedUnit : undefined);
const geometry = computed<RulerPathGeometry>(() => ({
  type: "path",
  d: cut.value === "curved" ? "M 12 110 C 58 110 58 22 122 22 S 194 128 268 68" : "M 12 116 H 84 Q 106 116 106 94 V 56 Q 106 24 138 24 H 268",
  viewBox: [0, 0, 280, 145],
  length: calibrated.value ? calibratedLength : undefined,
}));
const code = computed(() => vueExampleCode("UIRuler", {
  script: [`const path = ${JSON.stringify(geometry.value.d)}`],
  attributes: {
    geometry: { expression: `{ type: 'path', d: path, viewBox: [0, 0, 280, 145]${calibrated.value ? `, length: ${calibratedLength}` : ""} }` },
    unit: unit.value,
    label: "재단 경로 눈금",
  },
}));
</script>

<template>
  <PlaygroundExample id="ruler-path" title="곡선을 따라 누적 거리 표시하기" :code="code"
    description="SVG 경로를 지정하면 시작점부터 경로를 따라 잰 거리를 표시합니다. `length`를 지정하면 경로 전체를 해당 길이로 환산합니다.">
    <template #header>
      <UISelect v-model="cut" label="재단 경로" :options="cuts" size="sm" :clearable="false" />
      <UISwitch v-model="calibrated" :label="`${calibratedLength} ${calibratedUnit}로 환산`" size="sm" variant="outline" />
    </template>
    <UIRuler :geometry="geometry" :unit="unit" label="재단 경로 눈금" />
    <template #footer>
      <output>{{ unit ? `0–${calibratedLength} ${unit}` : "시작 0, SVG 좌표 단위" }}</output>
    </template>
  </PlaygroundExample>
</template>
