<script setup lang="ts">
import RulerExample from "~/components/examples/RulerExample.vue";
import source from "~/components/examples/RulerExample.vue?example-code&raw";

definePageMeta({
  title: "Ruler",
  description: "주어진 범위와 간격에 맞춰 가로 또는 세로 눈금을 표시합니다.",
  visualStates: false,
});
</script>

<template>
  <PlaygroundExampleSection id="usage" title="기본 사용법">
    <PlaygroundExample id="ruler-example" title="가로와 세로 눈금의 좌표 범위"
      description="orientation으로 방향을, end로 축의 마지막 값을 지정합니다. 단위와 길이는 작업 영역에 맞춥니다."
      :source="source">
      <RulerExample />
    </PlaygroundExample>
  </PlaygroundExampleSection>
</template>
