<script lang="ts">
export const options = [
  { value: "compact", label: "간결하게" },
  { value: "comfortable", label: "여유 있게" },
] as const;
</script>

<script setup lang="ts">
import { computed } from "vue";

const density = defineModel<string>({ default: "compact" });

const horizontal = defineModel<boolean>("horizontal", { default: false });

const readonly = defineModel<boolean>("readonly", { default: false });

const disabled = defineModel<boolean>("disabled", { default: false });

const attributes = computed(() => ({
  label: "화면 밀도",
  orientation: horizontal.value ? "horizontal" as const : undefined,
  readonly: readonly.value || undefined,
  disabled: disabled.value || undefined,
}));
</script>

<template>
  <UIRadioGroup v-model="density" :options="options" v-bind="attributes" />
</template>
