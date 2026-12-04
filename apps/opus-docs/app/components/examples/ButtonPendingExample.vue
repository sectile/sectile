<script setup lang="ts">
import { ref } from "vue";
import Example from "./ButtonPendingExampleDemo.vue";
import source from "./ButtonPendingExampleDemo.vue?example-code&raw";

const completed = ref(0);

const saved = ref("");
</script>

<template>
  <PlaygroundExample id="button-pending" title="요청 중 중복 실행 방지" description="초안 제목을 입력해 저장합니다. 모의 저장이 진행되는 동안 `loading`을 켜서 같은 요청이 반복되지 않게 합니다." :source="source">
    <Example v-model:saved="saved" v-model:completed="completed" />
    <template #footer>
      <output>{{ saved ? `저장한 초안 ${saved} (완료 요청 ${completed}건)` : "" }}</output>
    </template>
  </PlaygroundExample>
</template>
