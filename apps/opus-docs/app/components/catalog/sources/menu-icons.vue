<script lang="ts">
export const original = "Design system release";
</script>

<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ALargeSmall, CaseUpper, RotateCcw } from "@lucide/vue";

const title = defineModel<string>("title", { default: original });

const commands = [
  { id: "uppercase", parentID: null, label: "대문자로 바꾸기", icon: CaseUpper, text: original.toUpperCase() },
  { id: "lowercase", parentID: null, label: "소문자로 바꾸기", icon: ALargeSmall, text: original.toLowerCase() },
  { id: "reset", parentID: null, label: "원래 제목으로 되돌리기", icon: RotateCcw, text: original },
];

const handlers = defineComponentHandlers("Menu", {
  "invoke"({ value: id }) {
    const command = commands.find(item => item.id === id);
    if (command) title.value = command.text;
  },
});
</script>

<template>
  <UIMenu :items="commands" label="문서 제목 바꾸기" v-bind="handlers" />
</template>
