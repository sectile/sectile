<script setup lang="ts">
import CoordinateAxesExample from "~/components/examples/CoordinateAxesExample.vue";

definePageMeta({
  title: "CoordinateAxes",
  description: "3차원 모델의 X축, Y축, Z축과 눈금을 화면에 투영합니다.",
  visualStates: false,
});
</script>

<template>
  <PlaygroundExampleSection id="usage" title="기본 사용법">
    <CoordinateAxesExample />
  </PlaygroundExampleSection>
</template>
