<script setup lang="ts">
import { useTemporalDisplay, type DateValue } from '@sectile/opus'
import { ref } from 'vue'
import Example from '../sources/calendar-scroll.vue'

const birthday = ref<DateValue | null>(null)

const display = useTemporalDisplay()
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:birthday="birthday" />
    <template #footer><output>{{ birthday ? display.date(birthday) : '선택한 날짜가 없습니다' }}</output></template>
  </InternalExample>
</template>
