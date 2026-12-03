<script setup lang="ts">
import { FileList as UIFileList, type FileListItem } from "@connextable/ui";
import { computed } from "vue";

const { files, visibleCount } = defineProps<{ files: readonly FileListItem[]; visibleCount: number }>();
const items = computed(() => files.slice(0, visibleCount));
</script>

<template>
  <UIFileList :items="items" />
</template>
