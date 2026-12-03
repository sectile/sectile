<script setup lang="ts">
import RulerExample from "~/components/examples/RulerExample.vue";
import pairedAxesSource from "~/components/examples/RulerExample.vue?example-code&raw";
import RulerScaleExample from "~/components/examples/RulerScaleExample.vue";
import RulerViewportExample from "~/components/examples/RulerViewportExample.vue";
import RulerAngleExample from "~/components/examples/RulerAngleExample.vue";
import RulerPathExample from "~/components/examples/RulerPathExample.vue";
import RulerSpaceExample from "~/components/examples/RulerSpaceExample.vue";

definePageMeta({
  title: "Ruler",
  description: "직선과 작업 영역에 눈금자를 배치하고, 각도와 경로 거리, 3차원 좌표를 표시합니다.",
  visualStates: false,
});
</script>

<template>
  <PlaygroundExampleSection id="usage" title="기본 사용법">
    <PlaygroundExample id="ruler-example" title="작업 영역에 가로와 세로 눈금 배치하기"
      description="`Ruler`에 작업물의 `width`와 `height`를 전달하면 가로축과 세로축을 배치합니다. `unit`은 두 축이 만나는 모서리에 표시합니다."
      :source="pairedAxesSource">
      <RulerExample />
    </PlaygroundExample>
    <RulerScaleExample />
  </PlaygroundExampleSection>
  <PlaygroundExampleSection id="viewport" title="작업 영역과 좌표 맞추기">
    <RulerViewportExample />
    <p><code>fill</code>을 지정하면 부모의 크기에 맞춰 작업 영역을 채웁니다. <UIAnchor to="/components/workspace#workspace-example">Workspace의 캔버스 예제</UIAnchor>에서 확인할 수 있습니다.</p>
  </PlaygroundExampleSection>
  <PlaygroundExampleSection id="geometry" title="각도, 경로, 3차원 눈금">
    <RulerAngleExample />
    <RulerPathExample />
    <RulerSpaceExample />
  </PlaygroundExampleSection>
</template>
