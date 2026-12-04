<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { computed, ref } from "vue";

const items = [
  { id: "sort", parentID: null },
  { id: "recent", parentID: "sort" },
  { id: "name", parentID: "sort" },
];

const recentFiles = ["회의록", "배포 계획", "작업 안내"];

const sort = ref("recent");

const visibleFiles = computed(() => sort.value === "name"
  ? [...recentFiles].sort((a, b) => a.localeCompare(b, "ko"))
  : recentFiles);

const handlers = defineComponentHandlers("Menu", {
  "invoke"({ value: id }) {
    sort.value = id;
  },
});
</script>

<template>
  <div class="document-list">
    <UIMenu :items="items" label="문서 목록 정렬" v-bind="handlers">
      <UIMenuItem value="sort">정렬 기준</UIMenuItem>
      <UIMenuSubContent for="sort">
        <UIMenuItem value="recent">최근 수정순</UIMenuItem>
        <UIMenuItem value="name">이름순</UIMenuItem>
      </UIMenuSubContent>
    </UIMenu>
    <ol aria-label="문서 목록"><li v-for="file in visibleFiles" :key="file">{{ file }}</li></ol>
  </div>
</template>

<style scoped>
.document-list { display: grid; gap: var(--ui-space-sm); inline-size: min(100%, 18rem); }
</style>
