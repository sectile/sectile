<script setup lang="ts">
import DescriptionListExample from "~/components/examples/DescriptionListExample.vue";
import source from "~/components/examples/DescriptionListExample.vue?example-code&raw";

definePageMeta({
  title: "DescriptionList",
  description: "이름과 값, 상태, 바로 편집할 수 있는 입력을 같은 행에 표시합니다.",
  visualStates: false,
});
</script>

<template>
  <PlaygroundExampleSection id="usage" title="기본 사용법">
    <PlaygroundExample id="description-list-example" title="항목 값을 표시하고 그 자리에서 편집하기"
      description="value 슬롯에 상태 표시나 입력을 넣습니다. controlId를 입력의 id와 연결하면 항목 이름이 입력의 라벨로 동작합니다."
      :source="source">
      <DescriptionListExample class="description-list-preview" />
    </PlaygroundExample>
  </PlaygroundExampleSection>
</template>

<style scoped>
.description-list-preview { inline-size: min(100%, 26rem); }
</style>
