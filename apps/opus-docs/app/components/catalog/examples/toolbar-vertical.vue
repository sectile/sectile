<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { AlignCenter, AlignLeft, AlignRight } from "@lucide/vue";
import { ref } from "vue";

const items = ["left", "center", "right"] as const;
const activeItem = ref<string | null>("left");
const alignment = ref<"left" | "center" | "right">("left");
const toolbarHandlers = defineComponentHandlers("Toolbar", {
  "invoke"({ value: id }) {
    if (id === "left" || id === "center" || id === "right") alignment.value = id;
  },
});
</script>

<template>
  <div class="formatted-note">
    <UIToolbar v-model="activeItem" :items="items" orientation="vertical" label="문단 정렬" v-bind="toolbarHandlers">
      <UIToolbarItem value="left" label="왼쪽 정렬" :icon="AlignLeft" :pressed="alignment === 'left'" />
      <UIToolbarItem value="center" label="가운데 정렬" :icon="AlignCenter" :pressed="alignment === 'center'" />
      <UIToolbarItem value="right" label="오른쪽 정렬" :icon="AlignRight" :pressed="alignment === 'right'" />
    </UIToolbar>
    <p :style="{ textAlign: alignment }">금요일에 팀 회의가 있습니다.</p>
  </div>
</template>

<style scoped>
.formatted-note { display: flex; align-items: center; gap: var(--ui-space-sm); inline-size: min(100%, 24rem); }
.formatted-note p { flex: 1; min-inline-size: 0; margin: 0; }
</style>
