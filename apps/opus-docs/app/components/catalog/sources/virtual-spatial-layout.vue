<script lang="ts">
export const stationCount = 96;
</script>

<script setup lang="ts">
import { computed } from "vue";

const stations = Array.from({ length: stationCount }, (_, index) => ({
  id: index + 1,
  name: `점검 구역 ${index + 1}`,
}));

const compact = defineModel<boolean>("compact", { default: false });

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
  <UIVirtualSpatial :items="stations" :get-i-d="station => station.id" :get-rect="position"
    :item-attributes="itemAttributes"
    size-ownership="declared" data-ui-virtual-layout-motion aria-label="점검 구역 배치도">
    <template #item="{ value }">{{ value.name }}</template>
  </UIVirtualSpatial>
</template>
