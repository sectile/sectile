<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref } from "vue";

const { initialOrder = ["표지", "요약", "참고 자료"], saveOrder } = defineProps<{
  initialOrder?: readonly string[];
  saveOrder: (order: readonly string[]) => Promise<void>;
}>();
const items = ref<readonly string[]>(initialOrder);

const state = defineModel<"ready" | "saving" | "failed" | "saved">("state", { default: "ready" });

const reorderHandlers = defineComponentHandlers("SequenceReorder", {
  async "update:items"(nextOrder) {
    if (state.value === "saving") return;

    const previous = items.value;
    items.value = nextOrder;
    state.value = "saving";

    try {
      await saveOrder(nextOrder);
      state.value = "saved";
    } catch {
      items.value = previous;
      state.value = "failed";
    }
  },
});

</script>

<template>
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
</template>
