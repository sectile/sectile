<script setup lang="ts">
import { FileList as UIFileList, type FileListItem } from "@connextable/ui";

defineProps<{ items: readonly FileListItem[]; layout?: "list" | "grid" }>();
</script>

<template>
  <UIFileList :items="items" :layout="layout" />
</template>
