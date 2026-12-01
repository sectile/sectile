<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { computed, ref } from "vue";

const byName = ref(false);
const manualOrder = ref<readonly string[]>(["디자인", "개발", "기획"]);
const collator = new Intl.Collator("ko");
const visibleOrder = computed(() => byName.value ? [...manualOrder.value].sort(collator.compare) : manualOrder.value);
const reorderHandlers = defineComponentHandlers("SequenceReorder", {
  "onUpdate:items"(items) {
    manualOrder.value = items;
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="byName" variant="outline" size="sm" label="이름순 정렬" />
    </template>
    <UISequenceReorder
      :items="visibleOrder" controlled label="팀 표시 순서" :disabled="byName" keyboard-mode="preview"
      v-bind="reorderHandlers" v-slot="{ interaction, getPreviewState }"
    >
      <UIReorderGroup as="ul" framed :interaction="interaction" :get-preview-state="getPreviewState">
        <UISequenceReorderItem v-for="id in visibleOrder" :key="id" :value="id" as="li">
          {{ id }}
        </UISequenceReorderItem>
      </UIReorderGroup>
      <UIReorderFeedback :interaction="interaction" />
    </UISequenceReorder>
  </PlaygroundExample>
</template>
