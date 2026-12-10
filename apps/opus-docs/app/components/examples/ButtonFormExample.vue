<script setup lang="ts">
import { ref } from "vue";
import Example from "./ButtonFormExampleDemo.vue";
import source from "./ButtonFormExampleDemo.vue?example-code&raw";

const submitted = ref<string | null>(null);
</script>

<template>
  <PlaygroundExample id="button-submit" title="입력 폼 밖에서 제출하고 초기화하기" description="폼과 버튼이 떨어져 있을 때 `form`에 폼의 `id`를 전달합니다. `type`은 저장 버튼에 `submit`, 초기화 버튼에 `reset`을 지정합니다." :source="source">
    <Example v-model:submitted="submitted" />
    <template #footer>
      <output>{{ submitted === null ? "" : `저장한 이름 ${submitted || "없음"}` }}</output>
    </template>
  </PlaygroundExample>
</template>
