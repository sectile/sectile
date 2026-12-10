<script setup lang="ts">
import LayoutExampleGallery from "~/components/examples/LayoutExampleGallery.vue";
import sources from "~/components/examples/WorkspaceExample.vue?example-files&raw";
import propertySource from "~/components/examples/WorkspacePropertyExample.vue?example-code&raw";
import { layoutExampleById } from "~/data/layout-examples";

definePageMeta({
  title: "Workspace",
  description: "도구, 작업 영역, 속성 패널을 하나의 레이아웃에 배치합니다.",
  visualStates: false,
});

const propertyExample = layoutExampleById.get("workspace-property")!;
const workspaceExample = layoutExampleById.get("workspace-example")!;
</script>

<template>
  <PlaygroundExampleSection id="usage" title="기본 사용법">
    <LayoutExampleGallery class="workspace-layout-gallery" layout="workspace" />
  </PlaygroundExampleSection>
  <PlaygroundExampleSection id="examples" title="실전 예제">
    <PlaygroundExample :id="propertyExample.id" :title="propertyExample.title"
      description="속성 입력값은 확정할 때 캔버스에 반영됩니다."
      :source="propertySource">
      <UIAnchor :to="`/layout-preview/${propertyExample.id}`">{{ propertyExample.title }} 화면 예제 열기</UIAnchor>
    </PlaygroundExample>
    <PlaygroundExample :id="workspaceExample.id" :title="workspaceExample.title"
      description="탭마다 CanvasViewport의 배율과 위치를 유지합니다. 탭은 드래그나 <kbd>Alt</kbd>+<kbd>방향키</kbd>로 재정렬합니다."
      :sources="sources">
      <UIAnchor :to="`/layout-preview/${workspaceExample.id}`">{{ workspaceExample.title }} 화면 예제 열기</UIAnchor>
    </PlaygroundExample>
  </PlaygroundExampleSection>
</template>

<style scoped>
.workspace-layout-gallery { --layout-gallery-card-width: 22rem; }
</style>
