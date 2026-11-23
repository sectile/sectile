<script setup lang="ts">
import ButtonToggleExample from "~/components/examples/ButtonToggleExample.vue";
import ButtonToggleIconExample from "~/components/examples/ButtonToggleIconExample.vue";
import iconSource from "~/components/examples/ButtonToggleIconExample.vue?example-code&raw";

definePageMeta({
  title: "UIToggleButton",
  description: "한 동작의 켜짐과 꺼짐을 전환합니다.",
});
</script>

<template>
  <div>
    <PlaygroundExampleSection id="usage" title="기본 사용법">
      <ButtonToggleExample />
    </PlaygroundExampleSection>
    <PlaygroundExampleSection id="settings-and-behavior" title="설정과 동작">
      <PlaygroundExample
        id="button-toggle-icon"
        title="토글 버튼에 아이콘 표시"
        description="icon으로 고정 동작의 아이콘을 지정하고 v-model로 눌림 상태를 연결합니다."
        :source="iconSource"
      >
        <ButtonToggleIconExample />
      </PlaygroundExample>
    </PlaygroundExampleSection>
  </div>
</template>
