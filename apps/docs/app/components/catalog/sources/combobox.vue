<script lang="ts">
export const environments = [
  { value: 'production', label: '운영' },
  { value: 'stage', label: '검증' },
  { value: 'development', label: '개발' },
] as const
</script>

<script setup lang="ts">
const environment = defineModel<string | null>({ default: 'production' })
</script>

<template>
  <UICombobox
    v-model="environment"
    :options="environments"
    label="실행 환경"
    placeholder="이름으로 검색"
    clearable
  />
</template>
