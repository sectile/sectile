<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { FolderOpen, FilePlus } from "@lucide/vue";
import { ref } from "vue";

const commands = [
  { id: "file", parentID: null, label: "파일" },
  { id: "open", parentID: "file", label: "저장한 초안 불러오기", icon: FolderOpen },
  { id: "new", parentID: "file", label: "새 초안", icon: FilePlus },
];
const savedTitle = "팀 주간 회의";
const draft = ref(savedTitle);
const handlers = defineComponentHandlers("Menubar", {
  "invoke"({ value: id }) {
    if (id === "open") draft.value = savedTitle;
    if (id === "new") draft.value = "";
  },
});
</script>

<template>
  <div class="draft-editor">
    <UIMenubar :items="commands" label="초안 편집 메뉴" v-bind="handlers" />
    <UIInput v-model="draft" label="초안 제목" placeholder="초안 제목을 입력하세요" />
  </div>
</template>

<style scoped>
.draft-editor { display: grid; gap: var(--ui-space-sm); inline-size: min(100%, 24rem); }
</style>
