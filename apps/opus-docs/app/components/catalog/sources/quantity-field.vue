<script setup lang="ts">
const length = defineModel<{ value: string; unit: string } | null>("length", { default: () => ({ value: "1.25", unit: "metre" }) });
</script>

<template>
  <UIQuantityField v-model="length" unit="metre" unit-system="metric" label="길이" placeholder="예: 1.25" clearable />
</template>
