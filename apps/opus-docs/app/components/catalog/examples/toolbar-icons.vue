<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { Bold, Italic } from "@lucide/vue";
import { ref } from "vue";

const items = ["bold", "italic"];
const formats = ref<string[]>([]);
const toolbarHandlers = defineComponentHandlers("Toolbar", {
  "onInvoke:action"({ value: format }) {
    formats.value = formats.value.includes(format)
      ? formats.value.filter(value => value !== format)
      : [...formats.value, format];
  },
});
</script>

<template>
  <UIToolbar :items="items" default-value="bold" label="문단 서식" v-bind="toolbarHandlers">
    <UIToolbarItem value="bold" label="굵게" :icon="Bold" :pressed="formats.includes('bold')" />
    <UIToolbarItem value="italic" label="기울임" :icon="Italic" :pressed="formats.includes('italic')" />
  </UIToolbar>
</template>
