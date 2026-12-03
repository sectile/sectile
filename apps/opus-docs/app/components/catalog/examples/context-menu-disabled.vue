<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref } from "vue";

const commands = [
  { id: "copy", parentID: null },
  { id: "delete", parentID: null },
];
const copied = ref(false);
const menuHandlers = defineComponentHandlers("ContextMenu", {
  "onInvoke:action"({ value: id }) {
    copied.value = id === "copy";
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <div>
      <UIContextMenu :items="commands" :disabled-items="['delete']" v-bind="menuHandlers">
        <UIContextMenuTrigger as="div" tabindex="0">삭제가 잠긴 문서</UIContextMenuTrigger>
        <UIContextMenuContent>
          <UIMenuItem value="copy">복제</UIMenuItem>
          <UIMenuItem value="delete">삭제</UIMenuItem>
        </UIContextMenuContent>
      </UIContextMenu>
    </div>
    <template #footer>
      <output>{{ copied ? "문서를 복제했습니다." : "" }}</output>
    </template>
  </PlaygroundExample>
</template>
