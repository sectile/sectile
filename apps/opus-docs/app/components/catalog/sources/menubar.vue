<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref } from "vue";

const commands = [
  { id: "file", parentID: null, label: "파일" },
  { id: "new", parentID: "file", label: "새 초안" },
  { id: "save", parentID: "file", label: "초안 저장" },
  { id: "edit", parentID: null, label: "편집" },
  { id: "restore", parentID: "edit", label: "저장한 초안 불러오기" },
];

const savedTitle = defineModel<string>("savedTitle", { default: "팀 주간 회의" });

const draft = ref(savedTitle.value);

const menuHandlers = defineComponentHandlers("Menubar", {
  "invoke"({ value: id }) {
    if (id === "new") draft.value = "";
    if (id === "save" && draft.value.trim()) savedTitle.value = draft.value.trim();
    if (id === "restore") draft.value = savedTitle.value;
  },
});
</script>

<template>
  <div class="draft-editor">
    <UIMenubar :items="commands" :disabled-items="draft.trim() ? [] : ['save']" label="초안 편집 메뉴" v-bind="menuHandlers" />
    <UIInput v-model="draft" label="초안 제목" placeholder="초안 제목을 입력하세요" />
  </div>
</template>

<style scoped>
.draft-editor {
  display: grid;
  gap: var(--ui-space-sm);
  inline-size: min(100%, 24rem);
}
</style>
