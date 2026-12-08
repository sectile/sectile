<script setup lang="ts">
import { ref } from "vue";
import IconButtonExample from "~/components/examples/IconButtonExample.vue";
import IconButtonShapes from "~/components/examples/IconButtonShapes.vue";
import shapesSource from "~/components/examples/IconButtonShapes.vue?example-code&raw";

definePageMeta({
  title: "IconButton",
  description: "아이콘 하나로 동작을 표시하며 정사각형과 원형을 선택할 수 있습니다.",
});

const pressed = ref("");
</script>

<template>
  <div>
    <PlaygroundExampleSection id="usage" title="기본 사용법">
      <PlaygroundExample id="icon-button-shapes" title="정사각형과 원형 선택하기"
        description="기본 모양은 정사각형입니다. shape를 circle로 지정하면 같은 크기의 원형이 됩니다." :source="shapesSource">
        <IconButtonShapes @activate="pressed = $event" />
        <template #footer><output>{{ pressed || '버튼을 눌러 보세요.' }}</output></template>
      </PlaygroundExample>
    </PlaygroundExampleSection>
    <PlaygroundExampleSection id="settings-and-behavior" title="설정과 동작">
      <IconButtonExample />
    </PlaygroundExampleSection>
  </div>
</template>
