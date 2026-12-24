<script setup lang="ts">
import { type DateValue } from '@sectile/opus'

const stay = defineModel<{ start: DateValue; end: DateValue } | null>('stay', { default: null })
</script>

<template>
  <UIRangeCalendar v-model="stay" paging="scroll" label="숙박 기간" />
</template>
