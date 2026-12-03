<script setup lang="ts">
import { FileList as UIFileList, type FileListItem } from "@connextable/ui";

defineProps<{ items: readonly FileListItem[] }>();
defineEmits<{ select: [item: FileListItem] }>();
</script>

<template>
  <UIFileList :items="items">
    <template #actions="{ item }">
      <UIButton :label="`${item.name} 선택`" size="sm" variant="ghost" @click="$emit('select', item)">선택</UIButton>
    </template>
  </UIFileList>
</template>
