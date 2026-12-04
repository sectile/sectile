<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { Pin, PinOff, Star, StarOff } from "@lucide/vue";
import { computed, ref } from "vue";

const pinned = ref(false);
const favorite = ref(false);
const commands = computed(() => [
  { id: "pin", parentID: null, label: pinned.value ? "고정 해제" : "고정", icon: pinned.value ? PinOff : Pin },
  { id: "favorite", parentID: null, label: favorite.value ? "즐겨찾기에서 제거" : "즐겨찾기에 추가", icon: favorite.value ? StarOff : Star },
]);
const handlers = defineComponentHandlers("ContextMenu", {
  "invoke"({ value: id }) {
    if (id === "pin") pinned.value = !pinned.value;
    if (id === "favorite") favorite.value = !favorite.value;
  },
});
</script>

<template>
  <UIContextMenu :items="commands" label="문서 작업" v-bind="handlers">
    <template #trigger>
      <UIButton variant="outline" aria-keyshortcuts="Shift+F10">
        회의 기록 <UIBadge v-if="pinned">고정됨</UIBadge> <UIBadge v-if="favorite">즐겨찾기</UIBadge>
      </UIButton>
    </template>
  </UIContextMenu>
</template>
