<script setup lang="ts">
import { FileText, FolderOpen, History } from "@lucide/vue";
import type { CommandPaletteGroup, CommandPaletteItem } from "@connextable/ui";

const groups: readonly CommandPaletteGroup<CommandPaletteItem>[] = [{
  id: "documents",
  label: "문서 명령",
  items: [
    { id: "open", label: "프로젝트 열기", icon: FolderOpen },
    { id: "draft", label: "새 문서 만들기", icon: FileText },
    { id: "history", label: "최근 변경 보기", icon: History },
  ],
}];
</script>

<template>
  <UICommandPalette :groups="groups" label="문서 명령 검색" placeholder="명령 이름" />
</template>
