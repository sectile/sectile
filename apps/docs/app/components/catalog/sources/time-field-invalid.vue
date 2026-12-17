<script setup lang="ts">
import { type TimeValue } from '@sectile/opus'

const value = defineModel<TimeValue | null>('value', { default: () => ({ hour: 14, minute: 30, second: 0, millisecond: 0 }) })
</script>

<template>
  <div>
    <UITimeField v-model="value" label="발송 시간" precision="minute" />
  </div>
</template>
