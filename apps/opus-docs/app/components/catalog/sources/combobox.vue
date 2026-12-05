<script lang="ts">
export const environments = [
  { id: "production", label: "운영" },
  { id: "stage", label: "검증" },
  { id: "development", label: "개발" },
] as const;
</script>

<script setup lang="ts">
const environment = defineModel<string | null>({ default: "production" });
</script>

<template>
  <UICombobox
    v-model="environment"
    :items="environments"
    label="실행 환경"
    placeholder="이름으로 검색"
    clearable
  />
</template>
