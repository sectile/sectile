<script setup lang="ts">
// Indents an item's label by its tree level and draws the connector to its parent in a hierarchy group.
const { level } = defineProps<{
  /** The item's level from ReorderGroup's `items` or preview slot; level 1 is not indented. */
  level: number
}>()
</script>

<template>
  <span data-opus-reorder-indent :style="{ '--opus-reorder-depth': Math.max(level - 1, 0) }"><slot /></span>
</template>
