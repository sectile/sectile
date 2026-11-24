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
      description="시트의 도장을 선택한 뒤 속성 값을 입력하면 위치와 크기가 바로 바뀝니다. 도구에서 격자를 끄거나 용지를 화면에 맞출 수 있습니다."
      :source="source" wide>
      <WorkspaceExample />
    </PlaygroundExample>
  </PlaygroundExampleSection>
</template>
