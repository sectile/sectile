<script setup lang="ts">
import { computed, ref } from "vue";
import Example from "./RulerAngleExampleDemo.vue";
import source from "./RulerAngleExampleDemo.vue?example-code&raw";

const range = ref<string | null>("half");
const direction = ref<string | null>("initial");

const end = computed(() => range.value === "full" ? 360 : 180);
const rotation = computed(() => direction.value === "rotated" ? 45 : 0);

const ranges = [{ value: "half", label: "반원 (180°)" }, { value: "full", label: "원 전체 (360°)" }];

const directions = [{ value: "initial", label: "오른쪽 (0°)" }, { value: "rotated", label: "오른쪽 위 (45°)" }];
</script>

<template>
  <PlaygroundExample id="ruler-angle" title="원호에 각도 눈금 표시하기" description="`geometry`의 `start`와 `end`로 표시할 각도를 정합니다. `rotation`을 바꾸면 0°가 가리키는 방향이 돌아갑니다." :source="source">
    <template #header>
      <UISelect v-model="range" label="각도 범위" :options="ranges" size="sm" :clearable="false" />
      <UISelect v-model="direction" label="0° 방향" :options="directions" size="sm" :clearable="false" />
    </template>
    <Example :end :rotation />
    <template #footer>
      <output>0–{{ end }}, 기준 회전 {{ rotation }} (°)</output>
    </template>
  </PlaygroundExample>
</template>
