<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { FilePlus, FolderPlus, Plus } from "@lucide/vue";
import { ref } from "vue";

const commands = [
  { id: "file", parentID: null, label: "새 파일", icon: FilePlus },
  { id: "folder", parentID: null, label: "새 폴더", icon: FolderPlus },
];
const entries = ref(["회의 자료"]);
const handlers = defineComponentHandlers("MenuButton", {
  "invoke"({ value: id }) {
    const kind = id === "file" ? "파일" : "폴더";
    entries.value.push(`새 ${kind} ${entries.value.length}`);
  },
});
</script>

<template>
  <div class="entry-list">
    <UIMenuButton :items="commands" trigger-label="만들기" :trigger-icon="Plus" v-bind="handlers" />
    <ul aria-label="폴더 내용"><li v-for="entry in entries" :key="entry">{{ entry }}</li></ul>
  </div>
</template>

<style scoped>
.entry-list { inline-size: min(100%, 18rem); }
.entry-list ul { margin-block-start: var(--ui-space-sm); }
</style>
