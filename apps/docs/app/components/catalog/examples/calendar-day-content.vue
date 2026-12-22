<script setup lang="ts">
import { type DateValue } from '@sectile/opus'
import { ref } from 'vue'
import Example from '../sources/calendar-day-content.vue'

const picked = ref<DateValue | null>(null)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:picked="picked" />
    <template #footer><output>{{ picked ? `${picked.month}월 ${picked.day}일을 선택했습니다` : '선택한 날짜가 없습니다' }}</output></template>
  </InternalExample>
</template>
