<script setup lang="ts">
import LayoutExamplePreview from "~/components/examples/LayoutExamplePreview.vue";
import WorkspaceExample from "~/components/examples/WorkspaceExample.vue";
import source from "~/components/examples/compositions/WorkspaceLayout.vue?example-code&raw";
import WorkspacePropertyExample from "~/components/examples/WorkspacePropertyExample.vue";
import propertySource from "~/components/examples/WorkspacePropertyExample.vue?example-code&raw";

definePageMeta({
  title: "UIWorkspace",
  description: "도구, 작업 영역, 속성 패널을 하나의 레이아웃에 배치합니다.",
  visualStates: false,
});
</script>

<template>
  <PlaygroundExampleSection id="usage" title="기본 사용법">
    <PlaygroundExample id="workspace-example" title="캔버스에서 속성 편집"
      description="블록을 선택하고 속성에서 위치와 크기를 바로 바꿉니다. 레이아웃의 기본 슬롯에는 서비스의 캔버스를, property 슬롯에는 속성 입력을 연결합니다."
      :source="source" wide>
      <LayoutExamplePreview><WorkspaceExample /></LayoutExamplePreview>
    </PlaygroundExample>
  </PlaygroundExampleSection>
  <PlaygroundExampleSection id="examples" title="실전 예제">
    <PlaygroundExample id="workspace-property" title="속성 입력 연결"
      description="UIDescriptionList의 값 슬롯에 숫자 입력을 놓고, 같은 값을 캔버스의 블록 너비에 연결합니다."
      :source="propertySource" wide>
      <LayoutExamplePreview><WorkspacePropertyExample class="workspace-property-preview" /></LayoutExamplePreview>
    </PlaygroundExample>
  </PlaygroundExampleSection>
</template>

<style scoped>
.workspace-property-preview {
  --ui-workspace-height: auto;
  --ui-workspace-mobile-stage-height: 7rem;
}

.workspace-property-preview :deep(.ui-workspace__stage) {
  display: grid;
  align-items: center;
  box-sizing: border-box;
  min-block-size: var(--ui-workspace-mobile-stage-height);
  padding: var(--ui-space-lg);
}

.workspace-property-preview :deep(hr) {
  box-sizing: border-box;
  block-size: 2rem;
  margin: 0 auto var(--ui-space-sm);
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--ui-radius-sm);
  background: var(--ui-color-surface);
}

.workspace-property-preview :deep(output) {
  display: block;
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
  text-align: center;
}
</style>
