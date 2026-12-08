<script setup lang="ts">
import PathScaleExample from "~/components/examples/PathScaleExample.vue";

definePageMeta({
  title: "PathScale",
  description: "SVG 경로에서 시작점부터 잰 누적 거리를 표시합니다.",
  visualStates: false,
});
</script>

<template>
  <PlaygroundExampleSection id="usage" title="기본 사용법">
    <PathScaleExample />
  </PlaygroundExampleSection>
</template>
