<script setup lang="ts">
import { computed } from "vue";

const length = defineModel<string | null>("length", { default: "12.5" });

const unit = defineModel<string | null>("unit", { default: "cm" });

const clearable = defineModel<boolean>("clearable", { default: true });

const readonly = defineModel<boolean>("readonly", { default: false });

const attributes = computed(() => ({
  label: "부품 길이",
  placeholder: "예: 12.5",
  unit: unit.value ?? "cm",
  clearable: clearable.value || undefined,
  readonly: readonly.value || undefined,
}));
</script>

<template>
  <UINumberField v-model="length" v-bind="attributes" />
</template>
