<script setup lang="ts">
import { ref } from "vue";
import Example, { size, unit } from "./CoordinateAxesExampleDemo.vue";
import source from "./CoordinateAxesExampleDemo.vue?example-code&raw";

const projections = [{ value: "orthographic", label: "정투영" }, { value: "perspective", label: "원근 투영" }];

const viewpoints = [{ value: "diagonal", label: "비스듬히 보기" }, { value: "raised", label: "높은 위치에서 보기" }];

const projection = ref<string | null>("orthographic");

const viewpoint = ref<string | null>("diagonal");
</script>

<template>
  <PlaygroundExample id="coordinate-axes-example" title="3차원 좌표축의 투영 바꾸기" description="시점이나 투영 방식을 바꾸면 화면에서 축과 눈금의 위치가 달라집니다. 각 축의 길이와 좌표값은 유지됩니다." :source="source">
    <template #header>
      <UISelect v-model="projection" label="투영 방식" :options="projections" size="sm" :clearable="false" />
      <UISelect v-model="viewpoint" label="시점" :options="viewpoints" size="sm" :clearable="false" />
    </template>
    <Example v-model:projection="projection" v-model:viewpoint="viewpoint" />
    <template #footer>
      <output>X {{ size.x }}, Y {{ size.y }}, Z {{ size.z }} ({{ unit }})</output>
    </template>
  </PlaygroundExample>
</template>
