<script lang="ts">
export const icons = [
  { value: "RefreshCw", label: "새로고침", component: RefreshCw },
  { value: "Search", label: "검색", component: Search },
  { value: "Plus", label: "추가", component: Plus },
] as const;

export const sizes = ["sm", "md", "lg"] as const;
</script>

<script setup lang="ts">
import { Plus, RefreshCw, Search } from "@lucide/vue";
import { computed } from "vue";

const iconValue = defineModel<string | null>("iconValue", { default: "RefreshCw" });

const sizeValue = defineModel<string | null>("sizeValue", { default: "md" });

const spinnerValue = defineModel<string | null>("spinnerValue", { default: "default" });

const loading = defineModel<boolean>("loading", { default: false });

const icon = computed(() => icons.find(option => option.value === iconValue.value) ?? icons[0]);

const size = computed(() => sizes.find(value => value === sizeValue.value));

const spinner = computed<"arc" | "wave" | undefined>(() => {
  const value = spinnerValue.value;
  return value === "arc" || value === "wave" ? value : undefined;
});
</script>

<template>
  <UIButton :label="icon.label" :size="size" :loading="loading" :icon="icon.component">
    <template v-if="spinner" #loading><UISpinner :variant="spinner" /></template>
  </UIButton>
</template>
