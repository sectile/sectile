<script setup lang="ts">
import { UIToolbar, UIToolbarItem } from "@connextable/ui";
import { Bold, Italic } from "@lucide/vue";
import { ref } from "vue";

const items = ["bold", "italic"];
const formats = ref<string[]>([]);
function toggle(format: string) {
  formats.value = formats.value.includes(format)
    ? formats.value.filter(value => value !== format)
    : [...formats.value, format];
}
</script>

<template>
  <UIToolbar :items="items" default-value="bold" label="문단 서식" @invoke="toggle">
    <UIToolbarItem value="bold" label="굵게" :icon="Bold" :pressed="formats.includes('bold')" />
    <UIToolbarItem value="italic" label="기울임" :icon="Italic" :pressed="formats.includes('italic')" />
  </UIToolbar>
</template>
