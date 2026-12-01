<script setup lang="ts">
import { type DateTimeValue } from "@connextable/ui";
import { ref } from "vue";

const date = { year: 2026, month: 8, day: 22 };
const time = { hour: 10, minute: 0, second: 0, millisecond: 0 };
const appointment = ref<DateTimeValue | null>({ date, time });
const min = { date, time: { ...time, hour: 9 } };
const max = { date: { ...date, day: 24 }, time: { ...time, hour: 17 } };
</script>

<template>
  <UIDateTimeField picker v-model="appointment" :min="min" :max="max" input-layout="split" label="검토 예약 일시" precision="minute" />
</template>
