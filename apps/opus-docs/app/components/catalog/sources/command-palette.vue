<script setup lang="ts">
import type { CommandPaletteGroup, CommandPaletteItem } from "@connextable/ui";
import { ref } from "vue";

const query = ref("");
const selected = defineModel<string>("selected", { default: "선택한 명령 없음" });

const groups: readonly CommandPaletteGroup<CommandPaletteItem>[] = [
  {
    id: "view", label: "보기", items: [
      { id: "appearance", label: "화면 설정" },
      { id: "refresh", label: "새로고침" },
    ],
  },
  {
    id: "help", label: "도움말", items: [
      { id: "shortcuts", label: "단축키 설정" },
      { id: "help", label: "도움말 열기" },
    ],
  },
];
</script>

<template>
  <UICommandPalette v-model="query" class="command-palette" :groups="groups" label="명령 검색"
    placeholder="명령 이름 검색" @select="({ value }) => selected = value.label" />
</template>

<style scoped>
.command-palette { inline-size: min(100%, 30rem); }
</style>
