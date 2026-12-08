<script setup lang="ts">
import AngleScaleExample from "~/components/examples/AngleScaleExample.vue";

definePageMeta({
  title: "AngleScale",
  description: "원호에 각도 눈금을 표시하고 0°가 가리키는 방향을 지정합니다.",
  visualStates: false,
});
</script>

<template>
  <PlaygroundExampleSection id="usage" title="기본 사용법">
    <AngleScaleExample />
  </PlaygroundExampleSection>
</template>
