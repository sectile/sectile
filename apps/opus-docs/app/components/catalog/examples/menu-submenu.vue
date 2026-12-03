<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref } from "vue";

const items = [
  { id: "export", parentID: null },
  { id: "pdf", parentID: "export" },
  { id: "text", parentID: "export" },
];
const selected = ref("");
const menuHandlers = defineComponentHandlers("Menu", {
  "onInvoke:action"({ value: id }) {
    selected.value = id;
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <UIMenu :items="items" label="내보내기 명령" v-bind="menuHandlers">
      <UIMenuItem value="export">내보내기</UIMenuItem>
      <UIMenuSubContent for="export">
        <UIMenuItem value="pdf">PDF 내보내기</UIMenuItem>
        <UIMenuItem value="text">텍스트 내보내기</UIMenuItem>
      </UIMenuSubContent>
    </UIMenu>
    <template #footer>
      <output>{{ selected ? `선택한 파일 형식 ${selected}` : "" }}</output>
    </template>
  </PlaygroundExample>
</template>
