<script setup lang="ts">
import CanvasViewportExample from "~/components/examples/CanvasViewportExample.vue";
import CanvasViewportStaticExample from "~/components/examples/CanvasViewportStaticExample.vue";
import staticSource from "~/components/examples/CanvasViewportStaticExample.vue?example-code&raw";

definePageMeta({
  title: "CanvasViewport",
  description: "작업물을 이동하고 확대하며 눈금자와 격자를 작업물 좌표에 맞춥니다.",
  visualStates: false,
});
</script>

<template>
  <PlaygroundExampleSection id="usage" title="기본 사용법">
    <PlaygroundExample id="canvas-viewport-static" title="작업물의 가로와 세로 길이 표시하기"
      description="작업물 크기와 `rulers.unit`을 지정합니다. 정적 시안은 `interactive`를 끄고 표시할 수 있습니다."
      :source="staticSource">
      <CanvasViewportStaticExample />
    </PlaygroundExample>
  </PlaygroundExampleSection>
  <PlaygroundExampleSection id="settings-and-behavior" title="설정과 동작">
    <CanvasViewportExample />
  </PlaygroundExampleSection>
  <PlaygroundExampleSection id="composition-and-extension" title="조합과 확장">
    <p><code>fill</code>로 작업 영역을 채우고 문서마다 <code>v-model:view</code>를 연결하는 방식은 <UIAnchor to="/components/workspace#workspace-example">Workspace의 작업 탭 예제</UIAnchor>에서 확인할 수 있습니다.</p>
  </PlaygroundExampleSection>
</template>
