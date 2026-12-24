<script setup lang="ts">
import { type DateValue } from '@sectile/opus'

const stay = defineModel<{ start: DateValue; end: DateValue } | null>('stay', {
  default: () => ({ start: { year: 2026, month: 8, day: 29 }, end: { year: 2026, month: 9, day: 3 } }),
})
</script>

<template>
  <UIDateRangeField v-model="stay" picker paging="scroll" />
</template>
