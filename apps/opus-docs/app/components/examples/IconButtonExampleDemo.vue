<script setup lang="ts">
import { RefreshCw } from "@lucide/vue";
import { computed } from "vue";

const props = withDefaults(defineProps<{ loading?: boolean; spinnerValue?: string | null }>(), {
  loading: true,
  spinnerValue: "default",
});

const spinner = computed(() => {
  const value = props.spinnerValue;
  return value === "arc" || value === "wave" ? value : undefined;
});
</script>

<template>
  <UIIconButton :icon="RefreshCw" label="새로고침" :loading="loading">
    <template v-if="spinner" #loading><UISpinner :variant="spinner" /></template>
  </UIIconButton>
</template>
