<script setup lang="ts">
type DateValue = InstanceType<typeof import("#components").UIDateField>["$props"]["modelValue"];

const value = defineModel<DateValue>("value", { default: () => ({ year: 2026, month: 8, day: 22 }) });
</script>

<template>
  <div>
    <UIDateField v-model="value" label="서비스 시작일" />
  </div>
</template>
