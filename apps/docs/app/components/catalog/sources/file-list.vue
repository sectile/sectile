<script setup lang="ts">
const {
  items = [
    { id: 'brief', name: '프로젝트 기획서.pdf', size: 189440 },
    { id: 'notes', name: '회의록.md', size: 1248 },
  ],
  layout = 'list',
} = defineProps<{ items?: readonly { id: string; name: string; size?: number }[]; layout?: 'list' | 'grid' }>()
</script>

<template>
  <UIFileList :items :layout />
</template>
