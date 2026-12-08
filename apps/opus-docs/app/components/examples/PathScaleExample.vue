<script setup lang="ts">
import { ref } from "vue";
import Example, { calibratedLength, calibratedUnit } from "./PathScaleExampleDemo.vue";
import source from "./PathScaleExampleDemo.vue?example-code&raw";

const calibrated = ref(true);

const cuts = [{ value: "arch", label: "둥근 모서리" }, { value: "curved", label: "물결 모서리" }];

const cut = ref<string | null>("arch");
</script>

<template>
  <PlaygroundExample id="path-scale-example" title="곡선을 따라 누적 거리 표시하기" description="재단 경로를 바꾸면 눈금이 새 곡선을 따라 배치됩니다. `length`를 지정하면 경로 전체를 해당 길이로 환산합니다." :source="source">
    <template #header>
      <UISelect v-model="cut" label="재단 경로" :options="cuts" size="sm" :clearable="false" />
      <UISwitch v-model="calibrated" :label="`${calibratedLength} ${calibratedUnit}로 환산`" size="sm" variant="outline" />
    </template>
    <Example v-model:cut="cut" :calibrated />
    <template #footer>
      <output>{{ calibrated ? `0–${calibratedLength} ${calibratedUnit}` : "시작 0, SVG 좌표 단위" }}</output>
    </template>
  </PlaygroundExample>
</template>
