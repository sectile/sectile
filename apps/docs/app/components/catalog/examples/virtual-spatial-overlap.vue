<script setup lang="ts">

const nodes = [
  { id: '정류장', x: 16, y: 16, width: 132, height: 48, z: 2 },
  { id: '광장', x: 90, y: 42, width: 138, height: 48, z: 1 },
]
</script>

<template>
  <UIVirtualSpatial class="spatial-layers" :get-z-index="node => node.z"
    :items="nodes"
    :get-i-d="(node: typeof nodes[number]) => node.id"
    :get-rect="node => node"
    :initial-viewport="{ x: 0, y: 0, width: 724, height: 110 }"
    size-ownership="declared"
    aria-label="겹쳐 배치된 지점"
  >
    <template #item="{ value: node }">
      <span class="spatial-layer-label">{{ node.id }} <code>z={{ node.z }}</code></span>
    </template>
  </UIVirtualSpatial>
</template>

<style scoped>
.spatial-layers {
  block-size: 7rem;
}

.spatial-layer-label {
  display: block;
  text-align: end;
}
</style>
