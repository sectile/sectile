<script lang="ts">
export interface StudioClass {
  className: string
  instructor: string
  capacity: number
  booked: number
  status: '예약 가능' | '마감' | '휴강'
}

export interface StudioSlot {
  id: string
  time: string
  classes: readonly (StudioClass | null)[]
}
</script>

<script setup lang="ts">
import { computed } from 'vue'

const { slots } = defineProps<{ slots: readonly StudioSlot[] }>()

const days = ['월', '화', '수', '목', '금', '토', '일']
const tones = { '예약 가능': 'success', 마감: 'warning', 휴강: 'danger' } as const

// One row of cell IDs per grid row: the weekday labels first, then a start time and its seven classes.
const rows = computed(() => [
  ['day:time', ...days.map(day => `day:${day}`)],
  ...slots.map(slot => [`${slot.id}:time`, ...days.map((day, index) => `${slot.id}:${index}`)]),
])
</script>

<template>
  <!-- A week of stacked class cards stays a two-axis table, so it scrolls inline rather than squeezing seven days. -->
  <div data-opus-tabular-scroll role="region" aria-label="요가와 필라테스 주간 시간표 스크롤 영역" tabindex="0">
    <UIGrid :rows label="주간 수업 시간표" class="timetable__grid">
      <UIGridRow>
        <UIGridCell value="day:time"><strong>시작</strong></UIGridCell>
        <UIGridCell v-for="day in days" :key="day" :value="`day:${day}`"><strong>{{ day }}요일</strong></UIGridCell>
      </UIGridRow>
      <UIGridRow v-for="slot in slots" :key="slot.id">
        <UIGridCell :value="`${slot.id}:time`" data-opus-tabular-numeric>{{ slot.time }}</UIGridCell>
        <UIGridCell
          v-for="(item, index) in slot.classes" :key="index" :value="`${slot.id}:${index}`"
          :aria-label="item ? `${days[index]}요일 ${slot.time} ${item.className}, ${item.instructor}, ${item.status}` : `${days[index]}요일 ${slot.time} 수업 없음`"
        >
          <span v-if="item" class="timetable__class">
            <strong>{{ item.className }}</strong>
            <span>{{ item.instructor }}</span>
            <UIBadge dot :tone="tones[item.status]">
              {{ item.status === '휴강' ? '휴강' : `${item.booked}/${item.capacity}` }}
            </UIBadge>
          </span>
        </UIGridCell>
      </UIGridRow>
    </UIGrid>
  </div>
</template>

<style scoped>
.timetable__grid {
  min-inline-size: 56rem;
}

.timetable__class {
  display: grid;
  gap: 2px;
  min-inline-size: 0;
  font-size: var(--opus-font-size-body-sm);
}
</style>
