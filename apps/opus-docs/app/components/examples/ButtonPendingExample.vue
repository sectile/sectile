<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { onScopeDispose, ref } from "vue";
import source from "./ButtonPendingExample.vue?example-code&raw";

const pending = ref(false);
const completed = ref(0);
let timer: ReturnType<typeof setTimeout> | undefined;

const saveHandlers = defineComponentHandlers("Button", {
  onClick() {
    pending.value = true;
    timer = setTimeout(() => {
      completed.value++;
      pending.value = false;
    }, 1200);
  },
});

onScopeDispose(() => clearTimeout(timer));
</script>

<template>
  <PlaygroundExample
    id="button-pending"
    title="요청 중 중복 실행 방지"
    description="요청의 대기 상태를 loading에 연결하면 작업 중 버튼의 추가 실행을 막을 수 있습니다."
    :source="source"
  >
    <UIButton :loading="pending" v-bind="saveHandlers">저장</UIButton>
    <template #footer>
      <output>완료된 요청 {{ completed }}건</output>
    </template>
  </PlaygroundExample>
</template>
