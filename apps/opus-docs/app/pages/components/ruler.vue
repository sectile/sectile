<script setup lang="ts">
import RulerScaleExample from "~/components/examples/RulerScaleExample.vue";

definePageMeta({
  title: "Ruler",
  description: "가로 또는 세로 직선에 범위와 간격을 지정해 눈금을 표시합니다.",
  visualStates: false,
});
</script>

<template>
  <PlaygroundExampleSection id="usage" title="기본 사용법">
    <RulerScaleExample />
  </PlaygroundExampleSection>
</template>
