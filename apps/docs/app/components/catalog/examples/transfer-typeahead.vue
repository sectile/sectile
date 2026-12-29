<script setup lang="ts">

const nodes = [
  { id: 'available', parentID: null },
  { id: 'selected', parentID: null },
  { id: 'menu-1', parentID: 'available' },
  { id: 'menu-2', parentID: 'available' },
  { id: 'menu-3', parentID: 'available' },
  { id: 'menu-4', parentID: 'selected' },
] as const

const names: Record<string, string> = { 'menu-1': 'Calendar', 'menu-2': 'Documents', 'menu-3': 'Reports', 'menu-4': 'Settings' }
const labels: Record<string, string> = { 'menu-1': '일정', 'menu-2': '문서', 'menu-3': '보고서', 'menu-4': '설정' }
</script>

<template>
  <UITransfer :nodes="nodes" source-id="available" target-id="selected" :text-value="id => names[id] ?? id">
    <template #item="{ id }">{{ labels[id] }} ({{ names[id] }})</template>
  </UITransfer>
</template>
