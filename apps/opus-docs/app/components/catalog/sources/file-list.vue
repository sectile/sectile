<script setup lang="ts">
import type { FileListItem } from "@connextable/ui";

const {
  items = [
    { id: "brief", name: "프로젝트 기획서.pdf", size: 189440 },
    { id: "notes", name: "회의록.md", size: 1248 },
  ],
  layout = "list",
} = defineProps<{ items?: readonly FileListItem[]; layout?: "list" | "grid" }>();
</script>

<template>
  <UIFileList :items :layout />
</template>
