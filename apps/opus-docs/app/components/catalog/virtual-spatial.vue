<script setup lang="ts">

const nodes = Array.from({ length: 1000 }, (_, index) => ({
  id: `선반 ${index + 1}`,
  x: 12 + (index % 18) * 132 + Math.floor(index % 18 / 3) * 18,
  y: 12 + Math.floor(index / 18) * 76,
  width: 120,
  height: 64,
  checked: index % 5 !== 0,
}))
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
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
    <template #footer><output>선반 {{ nodes.length.toLocaleString("ko-KR") }}개</output></template>
  </PlaygroundExample>
</template>

<style scoped src="./example-label.css" />
<style scoped src="./example-surface.css" />
