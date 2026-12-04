<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref } from "vue";

const items = [
  { id: "view", parentID: null },
  { id: "left", parentID: "view" },
  { id: "center", parentID: "view" },
  { id: "right", parentID: "view" },
];

const searchText: Record<string, string> = { view: "보기", left: "Left", center: "Center", right: "Right" };

const alignment = ref<"left" | "center" | "right">("left");

const handlers = defineComponentHandlers("Menubar", {
  "invoke"({ value: id }) {
    if (id === "left" || id === "center" || id === "right") alignment.value = id;
  },
});
</script>

<template>
  <section class="document-preview" aria-label="문서 미리보기">
    <UIMenubar :items="items" :text-value="id => searchText[id] ?? id" label="문서 보기 메뉴" v-bind="handlers">
      <UIMenuItemLink value="view" as="button">보기</UIMenuItemLink>
      <UIMenuSubContent for="view">
        <UIMenuItemLink value="left" as="button">왼쪽 정렬</UIMenuItemLink>
        <UIMenuItemLink value="center" as="button">가운데 정렬</UIMenuItemLink>
        <UIMenuItemLink value="right" as="button">오른쪽 정렬</UIMenuItemLink>
      </UIMenuSubContent>
    </UIMenubar>
    <p :style="{ textAlign: alignment }">다음 주 월요일에 배포합니다.</p>
  </section>
</template>

<style scoped>
.document-preview { inline-size: min(100%, 24rem); }
.document-preview p { margin-block: var(--ui-space-sm) 0; }
</style>
