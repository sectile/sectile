<script setup lang="ts">
import { computed, ref } from "vue";
import Example, { shipments } from "../sources/command-palette-dialog.vue";

const filter = ref<ShipmentStatus>();
const visibleCount = computed(() => shipments.filter(shipment => !filter.value || shipment.status === filter.value).length);

type ShipmentStatus = (typeof shipments)[number]["status"];
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:filter="filter" />
    <template #footer><output>{{ filter ?? "전체 배송" }} {{ visibleCount }}건</output></template>
  </PlaygroundExample>
</template>
