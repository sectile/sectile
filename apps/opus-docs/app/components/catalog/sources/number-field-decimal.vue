<script setup lang="ts">
const value = defineModel<string | null>("value", { default: "12.5" });
</script>

<template>
  <UINumberField v-model="value" aria-label="부품 길이" unit="cm" placeholder="예: 12.75" clearable />
</template>
