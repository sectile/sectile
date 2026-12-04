<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { computed, ref } from "vue";

const items = [
  { id: "all", parentID: null },
  { id: "filter", parentID: null },
  { id: "meeting", parentID: "filter" },
  { id: "plan", parentID: "filter" },
];

const documents = [
  { title: "주간 회의록", kind: "meeting" },
  { title: "릴리스 일정", kind: "plan" },
  { title: "디자인 검토 회의록", kind: "meeting" },
];

const filter = ref("all");

const visible = computed(() => documents.filter(document => filter.value === "all" || document.kind === filter.value));

const handlers = defineComponentHandlers("MenuButton", {
  "invoke"({ value: id }) {
    filter.value = id;
  },
});
</script>

<template>
  <div class="document-list">
    <UIMenuButton :items="items" label="문서 목록 필터" v-bind="handlers">
      <UIMenuButtonTrigger>문서 보기</UIMenuButtonTrigger>
      <UIMenuButtonContent>
        <UIMenuItem value="all">모든 문서</UIMenuItem>
        <UIMenuItem value="filter">문서 종류</UIMenuItem>
        <UIMenuSubContent for="filter">
          <UIMenuItem value="meeting">회의록만 보기</UIMenuItem>
          <UIMenuItem value="plan">일정만 보기</UIMenuItem>
        </UIMenuSubContent>
      </UIMenuButtonContent>
    </UIMenuButton>
    <ul aria-label="문서 목록"><li v-for="document in visible" :key="document.title">{{ document.title }}</li></ul>
  </div>
</template>

<style scoped>
.document-list { inline-size: min(100%, 18rem); }
.document-list ul { margin-block-start: var(--ui-space-sm); }
</style>
