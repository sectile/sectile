<script setup lang="ts">
import type { FileListItem } from "@connextable/ui";

const { items = [{ id: "brief", name: "프로젝트 기획서.pdf", size: 189440 }] } = defineProps<{
  items?: readonly FileListItem[];
}>();
const emit = defineEmits<{ select: [item: FileListItem] }>();
</script>

<template>
  <UIFileList :items>
    <template #actions="{ item }">
      <UIButton :label="`${item.name} 선택`" size="sm" variant="ghost" @click="emit('select', item)">선택</UIButton>
    </template>
  </UIFileList>
</template>
