<script setup lang="ts">
import type { FileListItem } from "@connextable/ui";

const { items = [{ id: "notes", name: "회의록.md", size: 1248 }] } = defineProps<{
  items?: readonly FileListItem[];
}>();
</script>

<template>
  <UIFileList :items />
</template>
