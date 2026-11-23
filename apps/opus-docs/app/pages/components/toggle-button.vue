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
        title="고정 상태에 따라 아이콘 바꾸기"
        description="v-model로 연결한 고정 상태에 따라 핀 아이콘을 바꿉니다. 고정이 풀려 있으면 사선이 그어진 핀이 표시됩니다."
        :source="iconSource"
      >
        <ButtonToggleIconExample />
      </PlaygroundExample>
    </PlaygroundExampleSection>
  </div>
</template>
