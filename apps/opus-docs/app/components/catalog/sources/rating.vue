<script setup lang="ts">
import { computed } from "vue";

const items = ["1", "2", "3", "4", "5"];

const rating = defineModel<string>("rating", { default: "4" });

const readonly = defineModel<boolean>("readonly", { default: false });

const attributes = computed(() => ({
  label: "만족도",
  readonly: readonly.value || undefined,
}));
</script>

<template>
  <UIRating v-model="rating" :items="items" v-bind="attributes" />
</template>
