<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { computed, onScopeDispose, ref } from "vue";

const items = ref<readonly string[]>(["표지", "요약", "참고 자료"]);
const state = ref<"ready" | "saving" | "failed" | "saved">("ready");
const messages = {
  ready: "처음 저장은 실패하도록 설정되어 있습니다.",
  saving: "변경한 순서를 저장하는 중입니다.",
  failed: "저장에 실패해 이전 순서로 되돌렸습니다. 다시 옮겨 보세요.",
  saved: "변경한 순서를 저장했습니다.",
};
const status = computed(() => messages[state.value]);
let timer: ReturnType<typeof setTimeout> | undefined;

const reorderHandlers = defineComponentHandlers("SequenceReorder", {
  "onUpdate:items"(nextOrder) {
    if (state.value === "saving") return;

    const previous = items.value;
    const reject = state.value === "ready";
    items.value = nextOrder;
    state.value = "saving";

    timer = setTimeout(() => {
      if (reject) items.value = previous;
      state.value = reject ? "failed" : "saved";
    }, 1000);
  },
});

onScopeDispose(() => clearTimeout(timer));
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <UISequenceReorder
      :items="items" controlled :disabled="state === 'saving'" label="문서 페이지 순서" keyboard-mode="preview"
      v-bind="reorderHandlers" v-slot="{ interaction, getPreviewState }"
    >
      <UIReorderGroup as="ul" framed :interaction="interaction" :get-preview-state="getPreviewState">
        <UISequenceReorderItem v-for="id in items" :key="id" :value="id" as="li">
          {{ id }}
        </UISequenceReorderItem>
      </UIReorderGroup>
      <UIReorderFeedback :interaction="interaction" />
    </UISequenceReorder>
    <template #footer>
      <output :data-failed="state === 'failed' || undefined">{{ status }}</output>
    </template>
  </PlaygroundExample>
</template>
