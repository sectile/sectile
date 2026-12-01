<script setup lang="ts">
import { computed, ref } from "vue";
import { vueExampleCode } from "~/utils/vue-example-templates";

const progress = ref(25);
const code = computed(() => vueExampleCode("UIProgress", {
  script: [],
  attributes: { label: "검사 진행률", value: progress.value, showValue: true },
}));
</script>

<template>
  <PlaygroundExample
    id="progress-example"
    title="진행값으로 막대 채우기"
    description="value에 현재 진행값을 전달합니다. 진행 막대는 value가 max에서 차지하는 비율만큼 채워집니다."
    :code="code"
    wide
  >
    <template #header>
      <UIButton size="sm" :disabled="progress === 100" @click="progress += 25">검사 한 단계 완료</UIButton>
    </template>
    <UIProgress label="검사 진행률" :value="progress" show-value />
  </PlaygroundExample>
</template>
