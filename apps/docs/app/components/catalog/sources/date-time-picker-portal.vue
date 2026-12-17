<script setup lang="ts">
import { type DateTimeValue } from '@sectile/opus'
import { ref } from 'vue'

const { portal = true } = defineProps<{ portal?: boolean }>()

const appointment = ref<DateTimeValue | null>({
  date: { year: 2026, month: 8, day: 22 },
  time: { hour: 9, minute: 30, second: 0, millisecond: 0 },
})
</script>

<template>
  <UIDateTimeField picker v-model="appointment" label="예약 일시" :portal />
</template>
