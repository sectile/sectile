<script lang="ts">
export const nodeCount = 1000
</script>

<script setup lang="ts">
// Warehouse shelves: each line of 18 shelves is one aisle, in zones A to D; the code reads zone, aisle and shelf.
const nodes = Array.from({ length: nodeCount }, (_, index) => ({
  id: `${'ABCD'[Math.floor(index / 18 / 14)]}${String(Math.floor(index / 18) % 14 + 1).padStart(2, '0')}-${String(index % 18 + 1).padStart(2, '0')}`,
  x: 12 + (index % 18) * 132 + Math.floor(index % 18 / 3) * 18,
  y: 12 + Math.floor(index / 18) * 76,
  width: 120,
  height: 64,
  checked: index % 5 !== 0,
}))
</script>

<template>
  <div class="example-surface">
    <UIVirtualSpatial
      :items="nodes"
      :get-i-d="(node: typeof nodes[number]) => node.id"
      :get-rect="node => node"
      :initial-viewport="{ x: 0, y: 0, width: 706, height: 286 }"
      size-ownership="declared"
      role="region"
      tabindex="0"
      aria-label="창고 선반 배치도"
    >
      <template #item="{ value: node }">
        <strong class="example-label__name">{{ node.id }}</strong>
        <UIBadge dot :tone="node.checked ? 'success' : 'warning'">{{ node.checked ? '점검 완료' : '점검 대기' }}</UIBadge>
      </template>
    </UIVirtualSpatial>
  </div>
</template>

<style scoped>
:where(.example-label__name) {
  font-weight: 650;
}

</style>

<style scoped>
.example-surface {
  --example-surface-padding: var(--opus-space-sm);
  --example-surface-radius: var(--opus-radius-lg);

  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--example-surface-padding);
  min-inline-size: 0;
  padding: var(--example-surface-padding);
  border: 1px solid var(--opus-color-divider);
  border-radius: var(--example-surface-radius);
  background: var(--opus-color-surface-readonly);
}

</style>
