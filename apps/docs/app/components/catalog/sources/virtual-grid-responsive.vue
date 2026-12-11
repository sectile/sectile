<script setup lang="ts">
const items = Array.from({ length: 1000 }, (_, index) => ({
  id: `tile-${index}`,
  title: `항목 ${index + 1}`,
}))
</script>

<template>
  <UIVirtualGrid
    data-opus-virtual-layout-motion
    :items="items"
    :get-i-d="(item: typeof items[number]) => item.id"
    :min-lane-size="104" :max-lanes="4" :lane-gap="8"
    :item-size="44"
    :row-gap="8"
    aria-label="가상 그리드"
  >
    <template #item="{ value }">{{ value.title }}</template>
  </UIVirtualGrid>
</template>
