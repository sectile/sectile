<script setup lang="ts">
import LayoutExamplePreview from "~/components/examples/LayoutExamplePreview.vue";
import WorkspaceExample from "~/components/examples/WorkspaceExample.vue";
import source from "~/components/examples/compositions/WorkspaceLayout.vue?example-code&raw";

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
</template>
