<script setup lang="ts">
import { createDOMActionSource, useActionBinding, useAsyncAction } from "@connextable/ui";
import { useTemplateRef } from "vue";

const native = useTemplateRef<HTMLButtonElement>("native");
const source = createDOMActionSource({ focusTarget: () => native.value, feedbackTarget: () => native.value });
const { state, run } = useAsyncAction(async (_: void, { signal }) => {
  await new Promise(resolve => setTimeout(resolve, 700));
  signal.throwIfAborted();
  return "검토-기록.csv";
});
const action = useActionBinding({
  pending: () => state.value.status === "pending",
  canInvoke: () => state.value.status !== "pending",
  invoke: () => run(),
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <div class="example-actions">
      <UIButton :action="action">내보내기</UIButton>
      <button
        ref="native"
        type="button"
        :aria-busy="action.pending.value"
        :aria-disabled="!action.canInvoke.value"
        @click="action.invoke(source)"
      >
        {{ action.pending.value ? "준비 중" : "다른 조작부에서 내보내기" }}
      </button>
    </div>
    <template #footer>
      <output v-if="state.status === 'succeeded'">{{ state.result }} 준비 완료</output>
    </template>
  </PlaygroundExample>
</template>

<style scoped src="../example-actions.css" />
