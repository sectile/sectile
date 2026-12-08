<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref } from "vue";

const commands = [
  { id: "copy", parentID: null },
  { id: "delete", parentID: null },
];

const title = "주간 회의록";

const copies = ref<string[]>([]);

const menuHandlers = defineComponentHandlers("ContextMenu", {
  "invoke"({ value: id }) {
    if (id === "copy") copies.value.push(`${title} 사본 ${copies.value.length + 1}`);
  },
});
</script>

<template>
  <ul aria-label="문서 목록">
    <li>
      <UIContextMenu :items="commands" :disabled-items="['delete']" label="문서 동작" v-bind="menuHandlers">
        <UIContextMenuTrigger as-child>
          <div tabindex="0" aria-keyshortcuts="Shift+F10">{{ title }} <UIBadge>보호됨</UIBadge></div>
        </UIContextMenuTrigger>
        <UIContextMenuContent>
          <UIMenuItem value="copy">복제</UIMenuItem>
          <UIMenuItem value="delete">삭제</UIMenuItem>
        </UIContextMenuContent>
      </UIContextMenu>
    </li>
    <li v-for="copy in copies" :key="copy">{{ copy }}</li>
  </ul>
</template>
