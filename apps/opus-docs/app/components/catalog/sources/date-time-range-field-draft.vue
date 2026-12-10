<script lang="ts">
const defaultRange = () => ({ start: { date: { year: 2026, month: 8, day: 22 }, time: { hour: 9, minute: 0, second: 0, millisecond: 0 } }, end: { date: { year: 2026, month: 8, day: 22 }, time: { hour: 18, minute: 0, second: 0, millisecond: 0 } } });
</script>

<script setup lang="ts">
const range = defineModel<ReturnType<typeof defaultRange>>("range", { default: defaultRange });
</script>

<template>
  <UIDateTimeRangeField v-model="range" precision="minute" start-label="시작 일시" end-label="종료 일시" />
</template>
