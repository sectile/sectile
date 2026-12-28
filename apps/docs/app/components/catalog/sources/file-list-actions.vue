<script setup lang="ts">
interface ProjectFile { id: string; name: string; size?: number }

const { items = [{ id: 'brief', name: '프로젝트 기획서.pdf', size: 189440 }] } = defineProps<{
  items?: readonly ProjectFile[]
}>()
const emit = defineEmits<{ select: [file: ProjectFile] }>()
</script>

<template>
  <UIFileList :items>
    <template #actions="{ item }">
      <UIButton :label="`${item.name} 선택`" size="sm" variant="ghost" @click="emit('select', item)">선택</UIButton>
    </template>
  </UIFileList>
</template>
