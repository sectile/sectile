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
  <PlaygroundExampleSection id="usage" title="화면 예제">
    <LayoutExampleGallery class="workspace-layout-gallery" layout="workspace" />
  </PlaygroundExampleSection>
  <PlaygroundExampleSection id="examples" title="예제 코드">
    <PlaygroundExample :id="propertyExample.id" :title="propertyExample.title"
      description="속성 입력값은 확정할 때 캔버스에 반영됩니다."
      :source="propertySource" />
    <PlaygroundExample :id="workspaceExample.id" :title="workspaceExample.title"
      description="캔버스는 드래그로 이동하고 제스처나 Ctrl+스크롤로 확대할 수 있습니다. 탭을 끌거나 Alt+방향키로 순서를 바꿉니다."
      :sources="sources" />
  </PlaygroundExampleSection>
</template>

<style scoped>
.workspace-layout-gallery { --layout-gallery-card-width: 22rem; }
</style>
