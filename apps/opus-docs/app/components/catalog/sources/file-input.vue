<script lang="ts">
export const variants = ["compact", "card"] as const;
export const sampleFile = new File(["예제 검토 내용"], "검토 메모.txt", { type: "text/plain" });
</script>

<script setup lang="ts">
import { computed } from "vue";

const files = defineModel<readonly File[]>("files", { default: () => [sampleFile] });

const variant = defineModel<string | null>("variant", { default: "compact" });

const preview = defineModel<boolean>("preview", { default: false });

const clearable = defineModel<boolean>("clearable", { default: true });

const attributes = computed(() => ({
  label: "첨부 파일",
  variant: variants.find(value => value === variant.value),
  preview: preview.value || undefined,
  clearable: clearable.value ? undefined : false,
}));
</script>

<template>
  <UIFileInput v-model="files" v-bind="attributes" />
</template>
