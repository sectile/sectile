<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref } from "vue";

const items = [{ id: "rename", parentID: null }, { id: "duplicate", parentID: null }];
const labels: Record<string, string> = { rename: "이름 변경", duplicate: "복제" };
const selected = ref("");
const menuHandlers = defineComponentHandlers("ContextMenu", {
  "onInvoke:action"({ value: id }) {
    selected.value = id;
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <UIContextMenu :items="items" v-bind="menuHandlers">
      <UIContextMenuTrigger as="div" tabindex="0" aria-keyshortcuts="Shift+F10">키보드 메뉴 대상</UIContextMenuTrigger>
      <UIContextMenuContent>
        <UIMenuItem v-for="{ id } in items" :key="id" :value="id">
          {{ labels[id] }}
        </UIMenuItem>
      </UIContextMenuContent>
    </UIContextMenu>
    <template #footer>
      <output>{{ selected ? labels[selected] : "" }}</output>
    </template>
  </PlaygroundExample>
</template>
