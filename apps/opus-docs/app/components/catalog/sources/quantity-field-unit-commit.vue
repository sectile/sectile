<script setup lang="ts">
const value = defineModel<{ value: string; unit: string } | null>("value", { default: () => ({ value: "1.25", unit: "metre" }) });
</script>

<template>
  <UIQuantityField v-model="value" unit="metre" unit-system="metric" label="길이" clearable />
</template>
