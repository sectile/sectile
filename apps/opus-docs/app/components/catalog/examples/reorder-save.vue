<script setup lang="ts">
import { computed, ref } from "vue";
import Example from "../sources/reorder-save.vue";

const state = ref<"ready" | "saving" | "failed" | "saved">("ready");
let rejectNext = true;

async function saveOrder() {
  await new Promise<void>(resolve => setTimeout(resolve, 1000));
  if (rejectNext) {
    rejectNext = false;
    throw new Error("문서 순서를 저장하지 못했습니다.");
  }
}

const messages = {
  ready: "",
  saving: "변경한 순서를 저장하는 중입니다.",
  failed: "저장에 실패해 이전 순서로 되돌렸습니다. 다시 옮겨 보세요.",
  saved: "변경한 순서를 저장했습니다.",
};

const status = computed(() => messages[state.value]);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:state="state" :save-order="saveOrder" />
    <template #footer>
      <output :data-failed="state === 'failed' || undefined">{{ status }}</output>
    </template>
  </PlaygroundExample>
</template>
