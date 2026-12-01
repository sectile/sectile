<script setup lang="ts">
import StatusBarTextExample from "~/components/examples/StatusBarTextExample.vue";
import textSource from "~/components/examples/StatusBarTextExample.vue?example-code&raw";
import StatusBarButtonExample from "~/components/examples/StatusBarButtonExample.vue";
import buttonSource from "~/components/examples/StatusBarButtonExample.vue?example-code&raw";
import StatusBarToggleExample from "~/components/examples/StatusBarToggleExample.vue";
import toggleSource from "~/components/examples/StatusBarToggleExample.vue?example-code&raw";
import StatusBarProgressExample from "~/components/examples/StatusBarProgressExample.vue";
import progressSource from "~/components/examples/StatusBarProgressExample.vue?example-code&raw";
import StatusBarZoomExample from "~/components/examples/StatusBarZoomExample.vue";
import zoomSource from "~/components/examples/StatusBarZoomExample.vue?example-code&raw";

definePageMeta({
  title: "StatusBar",
  description: "작업 화면 아래에 현재 값, 짧은 조작, 진행 상태를 배치합니다.",
  componentParts: ["StatusBarText", "StatusBarButton", "StatusBarToggle", "StatusBarProgress"],
  visualStates: false,
});
</script>

<template>
  <div>
    <PlaygroundExampleSection id="usage" title="기본 사용법">
      <PlaygroundExample id="StatusBarText" title="값과 상태 표시하기"
        description="leading과 trailing에 항목을 나누어 배치합니다. StatusBarText에 접근성 라벨, 아이콘, 상태 색상을 지정할 수 있습니다."
        :source="textSource"><StatusBarTextExample /></PlaygroundExample>
    </PlaygroundExampleSection>
    <PlaygroundExampleSection id="settings-and-behavior" title="설정과 동작">
      <PlaygroundExample id="StatusBarButton" title="명령 버튼과 팝오버 트리거"
        description="StatusBarButton으로 명령을 실행하거나 기존 팝오버의 트리거를 구성합니다."
        :source="buttonSource"><StatusBarButtonExample /></PlaygroundExample>
      <PlaygroundExample id="StatusBarToggle" title="토글 상태 연결하기"
        description="v-model로 켜짐과 꺼짐을 연결합니다. 현재 상태는 키보드와 보조 기술에서도 확인할 수 있습니다."
        :source="toggleSource"><StatusBarToggleExample /></PlaygroundExample>
      <PlaygroundExample id="StatusBarProgress" title="진행 상태 표시하기"
        description="value가 null이면 미확정 상태를 표시합니다. 현재 값과 max가 정해지면 완료 비율을 표시합니다."
        :source="progressSource"><StatusBarProgressExample /></PlaygroundExample>
    </PlaygroundExampleSection>
    <PlaygroundExampleSection id="composition-and-extension" title="조합과 확장">
      <PlaygroundExample id="status-bar-zoom" title="값과 조작 버튼 묶기"
        description="같은 값을 표시하고 바꾸는 항목을 접근성 그룹으로 묶습니다. 값이 범위 끝에 도달하면 해당 방향의 버튼을 비활성화합니다."
        :source="zoomSource"><StatusBarZoomExample /></PlaygroundExample>
    </PlaygroundExampleSection>
  </div>
</template>
