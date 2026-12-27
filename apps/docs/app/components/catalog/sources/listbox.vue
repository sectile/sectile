<script lang="ts">
export const environments = [
  { value: 'production', label: '운영' },
  { value: 'staging', label: '검증' },
  { value: 'development', label: '개발' },
] as const
</script>

<script setup lang="ts">
const selected = defineModel<string | null>({ default: 'production' })
</script>

<template>
  <UIListbox v-model="selected" :options="environments" label="실행 환경" />
</template>
