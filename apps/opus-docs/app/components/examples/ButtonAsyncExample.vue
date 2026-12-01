<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { onScopeDispose, ref } from "vue";
import source from "./ButtonAsyncExample.vue?example-code&raw";

const pending = ref(false);
const message = ref("");
let attempt = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
onScopeDispose(() => clearTimeout(timer));

function saveDraft(attempt: number) {
  return new Promise<void>((resolve, reject) => {
    timer = setTimeout(() => {
      if (attempt === 1) reject(new Error("저장에 실패했습니다."));
      else resolve();
    }, 1500);
  });
}

const saveHandlers = defineComponentHandlers("Button", {
  async onClick() {
    if (pending.value) return;
    pending.value = true;
    message.value = "저장 중…";

    try {
      await saveDraft(++attempt);
      message.value = "저장했습니다.";
    } catch {
      message.value = "저장에 실패했습니다. 다시 시도하세요.";
    } finally {
      pending.value = false;
    }
  },
});
</script>

<template>
  <PlaygroundExample
    id="button-async"
    title="비동기 요청과 재시도"
    description="비동기 요청이 진행되는 동안 loading을 켭니다. 실패를 표시하고 같은 동작을 다시 실행할 수 있게 구성합니다."
    :source="source"
  >
    <UIButton :loading="pending" v-bind="saveHandlers">초안 저장</UIButton>
    <template #footer>
      <output>{{ message }}</output>
    </template>
  </PlaygroundExample>
</template>
