<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref } from "vue";

const items = [{ id: "favorite", parentID: null }, { id: "archive", parentID: null }];

const favorite = ref(false);

const archived = ref(false);

const menuHandlers = defineComponentHandlers("MenuButton", {
  "invoke"({ value: id }) {
    if (id === "favorite") favorite.value = !favorite.value;
    if (id === "archive") archived.value = !archived.value;
  },
});
</script>

<template>
  <div class="template-row">
    <strong>주간 회의록</strong>
    <UIBadge v-if="favorite">즐겨찾기</UIBadge>
    <UIBadge v-if="archived">보관됨</UIBadge>
    <UIMenuButton :items="items" v-bind="menuHandlers">
      <UIMenuButtonTrigger>템플릿 동작</UIMenuButtonTrigger>
      <UIMenuButtonContent>
        <UIMenuItem value="favorite">{{ favorite ? "즐겨찾기에서 제거" : "즐겨찾기에 추가" }}</UIMenuItem>
        <UIMenuItem value="archive">{{ archived ? "보관 해제" : "보관" }}</UIMenuItem>
      </UIMenuButtonContent>
    </UIMenuButton>
  </div>
</template>

<style scoped>
.template-row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-xs); }
</style>
