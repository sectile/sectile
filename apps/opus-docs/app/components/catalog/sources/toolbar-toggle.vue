<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { Bold, Copy } from "@lucide/vue";
import { ref } from "vue";

const items = ["bold", "copy"];

const bold = ref(false);

const copies = ref<{ name: string; bold: boolean }[]>([]);

const toolbarHandlers = defineComponentHandlers("Toolbar", {
  "invoke"({ value: value }) {
    if (value === "bold") bold.value = !bold.value;
    if (value === "copy") copies.value.push({ name: `회의 메모 사본 ${copies.value.length + 1}`, bold: bold.value });
  },
});
</script>

<template>
  <div class="formatted-note">
    <UIToolbar :items="items" label="회의 메모 도구" v-bind="toolbarHandlers">
      <UIToolbarItem value="bold" label="굵게" :icon="Bold" :pressed="bold" />
      <UIToolbarSeparator />
      <UIToolbarItem value="copy" label="복제" :icon="Copy" />
    </UIToolbar>
    <ul aria-label="메모 목록">
      <li :style="{ fontWeight: bold ? 700 : undefined }">회의 메모</li>
      <li v-for="copy in copies" :key="copy.name" :style="{ fontWeight: copy.bold ? 700 : undefined }">{{ copy.name }}</li>
    </ul>
  </div>
</template>

<style scoped>
.formatted-note ul { margin-block-start: var(--ui-space-sm); }
</style>
