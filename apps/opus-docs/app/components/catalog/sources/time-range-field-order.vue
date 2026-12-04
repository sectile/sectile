<script lang="ts">
const defaultRange = () => ({ start: { hour: 9, minute: 30, second: 0, millisecond: 0 }, end: { hour: 17, minute: 45, second: 0, millisecond: 0 } });
</script>

<script setup lang="ts">
const range = defineModel<ReturnType<typeof defaultRange>>("range", { default: defaultRange });
</script>

<template>
  <UITimeRangeField precision="minute" v-model="range" start-label="시작 시간" end-label="종료 시간">
    <UITimeRangeFieldStartInput />
    <UITimeRangeFieldEndInput />
  </UITimeRangeField>
</template>
