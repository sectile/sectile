<script lang="ts">
export const nodeCount = 1000
</script>

<script setup lang="ts">
const nodes = Array.from({ length: nodeCount }, (_, index) => ({
  id: `선반 ${index + 1}`,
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
      size-ownership="declared"
      role="region"
      tabindex="0"
      aria-label="좌표로 배치된 지점"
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
