<script setup lang="ts">
type TimeValue = InstanceType<typeof import("#components").UITimeField>["$props"]["modelValue"];

const value = defineModel<TimeValue>("value", { default: () => ({ hour: 14, minute: 30, second: 0, millisecond: 0 }) });
</script>

<template>
  <div>
    <UITimeField v-model="value" label="발송 시간" precision="minute" />
  </div>
</template>
