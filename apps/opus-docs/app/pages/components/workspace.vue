<script setup lang="ts">
import WorkspaceExample from "~/components/examples/WorkspaceExample.vue";
import source from "~/components/examples/WorkspaceExample.vue?example-code&raw";

definePageMeta({
  title: "UIWorkspace",
  description: "도구, 작업 영역, 속성 패널을 하나의 레이아웃에 배치합니다.",
  visualStates: false,
});
</script>

<template>
  <PlaygroundExampleSection id="usage" title="기본 사용법">
    <PlaygroundExample id="workspace-example" title="제작 시트에서 속성 편집"
      description="시트의 도장을 선택하고 속성에서 위치와 크기를 바로 바꿉니다. 작업 영역의 위쪽과 왼쪽에서 용지 기준 밀리미터 눈금을 확인할 수 있습니다."
      :source="source" wide>
      <WorkspaceExample />
    </PlaygroundExample>
  </PlaygroundExampleSection>
</template>
