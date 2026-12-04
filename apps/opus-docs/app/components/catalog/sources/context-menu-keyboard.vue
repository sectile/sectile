<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref } from "vue";

const items = [{ id: "complete", parentID: null }];

const completed = ref(false);

const menuHandlers = defineComponentHandlers("ContextMenu", {
  "invoke"({ value: id }) {
    if (id === "complete") completed.value = !completed.value;
  },
});
</script>

<template>
  <UIContextMenu :items="items" label="할 일 동작" v-bind="menuHandlers">
    <UIContextMenuTrigger as="div" tabindex="0" aria-keyshortcuts="Shift+F10">
      주간 회의 준비 <UIBadge :tone="completed ? 'success' : 'neutral'">{{ completed ? "완료" : "할 일" }}</UIBadge>
    </UIContextMenuTrigger>
    <UIContextMenuContent>
      <UIMenuItem value="complete">{{ completed ? "할 일로 되돌리기" : "완료로 표시" }}</UIMenuItem>
    </UIContextMenuContent>
  </UIContextMenu>
</template>
