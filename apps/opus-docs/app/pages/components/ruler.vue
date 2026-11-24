<script setup lang="ts">
import RulerExample from "~/components/examples/RulerExample.vue";
import source from "~/components/examples/RulerExample.vue?example-code&raw";

definePageMeta({
  title: "UIRuler",
  description: "주어진 범위와 간격에 맞춰 가로 또는 세로 눈금을 표시합니다.",
  visualStates: false,
});
</script>

<template>
  <PlaygroundExampleSection id="usage" title="기본 사용법">
    <PlaygroundExample id="ruler-example" title="용지에 가로와 세로 눈금 배치"
      description="눈금자와 용지가 같은 축의 길이를 공유하도록 배치합니다. 용지의 단위와 크기는 사용하는 화면에서 정합니다."
      :source="source">
      <RulerExample />
    </PlaygroundExample>
  </PlaygroundExampleSection>
</template>
