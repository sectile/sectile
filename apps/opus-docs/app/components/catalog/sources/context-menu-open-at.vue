<script setup lang="ts">
import { defineComponentHandlers, type ContextMenu } from "@connextable/ui";
import { ref, useTemplateRef } from "vue";

const items = [{ id: "complete", parentID: null }];
const completed = ref(false);
const task = useTemplateRef<HTMLElement>("task");
const menu = useTemplateRef<InstanceType<typeof ContextMenu>>("menu");

const menuHandlers = defineComponentHandlers("ContextMenu", {
  "invoke"({ value }) {
    if (value === "complete") completed.value = !completed.value;
  },
});

function openMenu(event: MouseEvent) {
  if (!task.value || !(event.currentTarget instanceof HTMLElement)) return;
  menu.value?.openAt({ anchorRect: task.value.getBoundingClientRect(), restoreFocusTarget: event.currentTarget });
}
</script>

<template>
  <p>
    <span ref="task">주간 회의 준비</span>
    <UIBadge :tone="completed ? 'success' : 'neutral'">{{ completed ? "완료" : "할 일" }}</UIBadge>
  </p>
  <UIContextMenu ref="menu" v-slot="{ open }" :items="items" label="할 일 동작" v-bind="menuHandlers">
    <UIContextMenuTrigger as-child>
      <UIButton size="sm" variant="outline" aria-haspopup="menu" :aria-expanded="open" @click="openMenu">동작 열기</UIButton>
    </UIContextMenuTrigger>
    <UIContextMenuContent>
      <UIMenuItem value="complete">{{ completed ? "할 일로 되돌리기" : "완료로 표시" }}</UIMenuItem>
    </UIContextMenuContent>
  </UIContextMenu>
</template>
