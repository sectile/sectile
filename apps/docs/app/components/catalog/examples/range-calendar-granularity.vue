<script setup lang="ts">
import { type DateValue } from '@sectile/opus'
import { ref } from 'vue'
import Example, { units, type Unit } from '../sources/range-calendar-granularity.vue'

const unit = ref<Unit>('month')
const picked = ref<{ start: DateValue; end: DateValue } | null>(null)
const period = (value: DateValue) => ({
  day: `${value.year}년 ${value.month}월 ${value.day}일`,
  week: `${value.year}년 ${value.month}월 ${value.day}일 시작 주`,
  month: `${value.year}년 ${value.month}월`,
  year: `${value.year}년`,
})[unit.value]
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalExampleControl v-slot="{ labelId }" label="선택 단위">
        <UISelect v-model="unit" :options="units" size="sm" :aria-labelledby="labelId" @update:model-value="picked = null" />
      </InternalExampleControl>
    </template>
    <Example v-model:picked="picked" :unit />
    <template #footer>
      <output>{{ picked ? `${period(picked.start)}부터 ${period(picked.end)}까지` : '선택한 기간이 없습니다' }}</output>
    </template>
  </InternalExample>
</template>
