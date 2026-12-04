<script lang="ts">
export const environments = [
  { id: "production", label: "운영" },
  { id: "stage", label: "검증" },
  { id: "development", label: "개발" },
] as const;
</script>

<script setup lang="ts">
const environment = defineModel<string | null>({ default: "production" });

const matches = (label: string, query: string) => label.toLowerCase().includes(query.trim().toLowerCase());
</script>

<template>
  <UICombobox
    v-model="environment"
    :items="environments"
    :matches="matches"
    label="실행 환경"
    placeholder="이름으로 검색"
    clearable
  />
</template>
