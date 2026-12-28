<script setup lang="ts">
const { items = [{ id: 'notes', name: '회의록.md', size: 1248 }] } = defineProps<{
  items?: readonly { id: string; name: string; size?: number }[]
}>()
</script>

<template>
  <UIFileList :items />
</template>
