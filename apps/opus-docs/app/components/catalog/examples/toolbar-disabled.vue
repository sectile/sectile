<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { Bold, Italic, Underline } from "@lucide/vue";
import { ref } from "vue";

const items = ["bold", "italic", "underline"] as const;
const activeItem = ref<string | null>("bold");
const marks = ref({ bold: false, underline: false });
const toolbarHandlers = defineComponentHandlers("Toolbar", {
  "invoke"({ value: id }) {
    if (id === "bold" || id === "underline") marks.value[id] = !marks.value[id];
  },
});
</script>

<template>
  <div class="formatted-note">
    <UIToolbar v-model="activeItem" :items="items" :disabled-items="['italic']" label="문단 서식" v-bind="toolbarHandlers">
      <UIToolbarItem value="bold" label="굵게" :icon="Bold" :pressed="marks.bold" />
      <UIToolbarItem value="italic" label="기울임" :icon="Italic" />
      <UIToolbarItem value="underline" label="밑줄" :icon="Underline" :pressed="marks.underline" />
    </UIToolbar>
    <p :style="{ fontWeight: marks.bold ? 700 : undefined, textDecoration: marks.underline ? 'underline' : undefined }">
      금요일에 팀 회의가 있습니다.
    </p>
  </div>
</template>

<style scoped>
.formatted-note p { margin: var(--ui-space-sm) 0 0; }
</style>
