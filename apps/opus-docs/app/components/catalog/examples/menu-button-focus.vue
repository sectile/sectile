<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref } from "vue";

const items = [{ id: "duplicate", parentID: null }, { id: "archive", parentID: null }];
const selected = ref("");
const menuHandlers = defineComponentHandlers("MenuButton", {
  "onInvoke:action"({ value: id }) {
    selected.value = id;
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <div>
      <UIMenuButton :items="items" v-bind="menuHandlers">
        <UIMenuButtonTrigger>템플릿 동작</UIMenuButtonTrigger>
        <UIMenuButtonContent>
          <UIMenuItem value="duplicate">복제</UIMenuItem>
          <UIMenuItem value="archive">보관</UIMenuItem>
        </UIMenuButtonContent>
      </UIMenuButton>
    </div>
    <template #footer>
      <output><template v-if="selected">{{ selected === "duplicate" ? "복제" : "보관" }} 선택</template></output>
    </template>
  </PlaygroundExample>
</template>
