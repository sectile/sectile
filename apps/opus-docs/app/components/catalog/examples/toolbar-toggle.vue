<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { Bold, Copy } from "@lucide/vue";
import { ref } from "vue";

const items = ["bold", "copy"];
const bold = ref(false);
const copied = ref(false);

const toolbarHandlers = defineComponentHandlers("Toolbar", {
  "onInvoke:action"({ value: value }) {
    if (value === "bold") bold.value = !bold.value;
    if (value === "copy") copied.value = true;
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <UIToolbar :items="items" label="문단 도구" v-bind="toolbarHandlers">
      <UIToolbarItem value="bold" label="굵게" :icon="Bold" :pressed="bold" />
      <UIToolbarSeparator />
      <UIToolbarItem value="copy" label="복제" :icon="Copy" />
    </UIToolbar>
    <template #footer>
      <output :style="{ fontWeight: bold ? 700 : 400 }">
        {{ copied ? "회의 메모 복제본" : "회의 메모" }}
      </output>
    </template>
  </PlaygroundExample>
</template>
