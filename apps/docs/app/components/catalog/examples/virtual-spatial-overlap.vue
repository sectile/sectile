<script setup lang="ts">

const nodes = [
  { id: '정류장', x: 16, y: 16, width: 132, height: 48, z: 2 },
  { id: '광장', x: 90, y: 42, width: 138, height: 48, z: 1 },
]
</script>

<template>
  <UIVirtualSpatial :get-z-index="node => node.z"
    :items="nodes"
    :get-i-d="(node: typeof nodes[number]) => node.id"
    :get-rect="node => node"
    size-ownership="declared"
    aria-label="겹쳐 배치된 지점"
    style="--opus-virtual-height: 7rem"
  >
    <template #item="{ value: node }">
      <span class="spatial-layer-label">{{ node.id }} <code>z={{ node.z }}</code></span>
    </template>
  </UIVirtualSpatial>
</template>

<style scoped>
.spatial-layer-label {
  display: block;
  text-align: end;
}
</style>
