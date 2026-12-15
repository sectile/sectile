<script setup lang="ts">
import { type DateValue } from '@sectile/opus'
import { ref } from 'vue'

type Unit = 'day' | 'week' | 'month' | 'year'

const units: { value: Unit; label: string }[] = [
  { value: 'day', label: '일' },
  { value: 'week', label: '주' },
  { value: 'month', label: '월' },
  { value: 'year', label: '연' },
]
const unit = ref<Unit>('week')
const picked = ref<DateValue | null>(null)
const pad = (value: number) => String(value).padStart(2, '0')
</script>

<template>
  <div class="granularity">
    <UIRadioGroup v-model="unit" :options="units" aria-label="선택 단위" orientation="horizontal" @update:model-value="picked = null" />
    <UICalendar :key="unit" v-model="picked" :granularity="unit" label="선택 단위별 달력" />
    <output aria-live="polite">
      {{ picked ? `${picked.year}-${pad(picked.month)}-${pad(picked.day)}부터` : '선택한 기간이 없습니다' }}
    </output>
  </div>
</template>

<style scoped>
.granularity {
  display: grid;
  gap: 0.75rem;
  justify-items: start;
}
</style>
