<script setup lang="ts">
import LayoutExampleGallery from "~/components/examples/LayoutExampleGallery.vue";
import sources from "~/components/examples/WorkspaceExample.vue?example-files&raw";
import propertySource from "~/components/examples/WorkspacePropertyExample.vue?example-code&raw";

definePageMeta({
  title: "Workspace",
  description: "도구, 작업 영역, 속성 패널을 하나의 레이아웃에 배치합니다.",
  visualStates: false,
});
</script>

<template>
  <PlaygroundExampleSection id="usage" title="화면 예제">
    <LayoutExampleGallery class="workspace-layout-gallery" layout="workspace" />
  </PlaygroundExampleSection>
  <PlaygroundExampleSection id="examples" title="예제 코드">
    <PlaygroundExample id="workspace-property" title="속성 패널에서 캔버스 요소 편집"
      description="선택한 요소의 속성을 패널의 입력에 연결합니다. 입력값을 확정하면 캔버스에도 반영됩니다. 도구 레일에는 가이드 표시처럼 캔버스를 조작하는 도구를 배치합니다."
      :source="propertySource" />
    <PlaygroundExample id="workspace-example" title="작업 탭과 캔버스 탐색"
      description="작업마다 캔버스의 위치와 배율을 관리합니다. 캔버스는 드래그로 이동하고 제스처나 Ctrl+스크롤로 확대할 수 있습니다. 탭을 끌거나 Alt+방향키로 순서를 바꿉니다."
      :sources="sources" />
  </PlaygroundExampleSection>
</template>

<style scoped>
.workspace-layout-gallery { --layout-gallery-card-width: 22rem; }
</style>
