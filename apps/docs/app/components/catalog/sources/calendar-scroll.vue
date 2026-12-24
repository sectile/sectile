<script setup lang="ts">
import { type DateValue } from '@sectile/opus'

const birthday = defineModel<DateValue | null>('birthday', { default: null })

const initial = { year: 1995, month: 6, day: 15 }
const max = { year: 2026, month: 12, day: 31 }
</script>

<template>
  <UICalendar v-model="birthday" paging="scroll" :default-highlighted-value="initial" :max="max" label="생년월일" />
</template>
