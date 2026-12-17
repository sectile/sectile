<script setup lang="ts">
import { type DateValue } from '@sectile/opus'

const value = defineModel<DateValue | null>('value', { default: () => ({ year: 2026, month: 8, day: 22 }) })
</script>

<template>
  <div>
    <UIDateField v-model="value" label="서비스 시작일" />
  </div>
</template>
