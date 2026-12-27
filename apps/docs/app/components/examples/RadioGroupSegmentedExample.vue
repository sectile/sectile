<script setup lang="ts">
import { ref } from 'vue'

const options = [
  { value: 'day', label: '일' },
  { value: 'week', label: '주' },
  { value: 'month', label: '월' },
]
const period = ref<string | null>('week')
</script>

<template>
  <UIRadioGroup v-model="period" variant="segmented" :options="options" label="보는 기간" />
</template>
