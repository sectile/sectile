<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref } from "vue";

const commands = [
  { id: "new-project", parentID: null, label: "새 프로젝트" },
  { id: "open-project", parentID: null, label: "프로젝트 열기" },
  { id: "save-project", parentID: null, label: "프로젝트 저장" },
];
const lastAction = ref("");
const menuHandlers = defineComponentHandlers("Menu", {
  "onInvoke:action"({ value: id }) {
    lastAction.value = id;
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <UIMenu :items="commands" label="프로젝트 명령" v-bind="menuHandlers" />
    <template #footer>
      <output>{{ commands.find(item => item.id === lastAction)?.label ?? "실행한 명령 없음" }}</output>
    </template>
  </PlaygroundExample>
</template>
