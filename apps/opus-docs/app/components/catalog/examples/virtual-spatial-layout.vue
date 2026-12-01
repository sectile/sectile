<script setup lang="ts">
import { computed, ref } from "vue";

const compact = ref(false);
const stations = Array.from({ length: 96 }, (_, index) => ({
  id: index + 1,
  name: `점검 구역 ${index + 1}`,
}));
const position = computed(() => {
  const columns = compact.value ? 4 : 8;
  return (station: typeof stations[number]) => {
    const index = station.id - 1;
    return { x: 8 + index % columns * 122, y: 8 + Math.floor(index / columns) * 59, width: 114, height: 51 };
  };
});

function itemAttributes(station: typeof stations[number]) {
  return { "data-ui-virtual-current": station.id % 11 === 0 || undefined };
}
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="compact" variant="outline" size="sm" label="4열로 배치" />
    </template>
    <UIVirtualSpatial :items="stations" :get-i-d="station => station.id" :get-rect="position"
      :item-attributes="itemAttributes"
      size-ownership="declared" data-ui-virtual-layout-motion aria-label="점검 구역 배치도">
      <template #item="{ value }">{{ value.name }}</template>
    </UIVirtualSpatial>
    <template #footer>
      <output>{{ compact ? '4열 배치' : '8열 배치' }} (구역 {{ stations.length }}개)</output>
    </template>
  </PlaygroundExample>
</template>
