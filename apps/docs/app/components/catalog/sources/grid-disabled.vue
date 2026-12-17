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

// The cell that has the keyboard focus, as `<slot id>:<weekday index>`, for the application to show.
const highlighted = defineModel<string | null>('highlighted', { default: null })

const days = ['월', '화', '수', '목']
const rows = computed(() => slots.map(slot => days.map((_, index) => `${slot.id}:${index}`)))

// Empty, full and cancelled classes cannot be booked, so the arrow keys skip them.
const unavailable = computed(() => slots.flatMap(slot => slot.classes.flatMap((item, index) =>
  item === null || item.status !== '예약 가능' ? [`${slot.id}:${index}`] : [])))
</script>

<template>
  <UIGrid v-model:highlighted-value="highlighted" :rows :disabled-items="unavailable" label="예약할 수 있는 수업">
    <UIGridRow v-for="slot in slots" :key="slot.id">
      <UIGridCell
        v-for="(item, index) in slot.classes" :key="index" :value="`${slot.id}:${index}`"
        :aria-label="item ? `${days[index]}요일 ${slot.time} ${item.className}, ${item.status}` : `${days[index]}요일 ${slot.time} 수업 없음`"
      >
        <!-- A narrow column cuts each line short with an ellipsis instead of wrapping it. -->
        <template v-if="item">
          <strong>{{ slot.time }} {{ item.className }}</strong><br>
          <UIBadge dot :tone="item.status === '예약 가능' ? 'success' : 'warning'">{{ item.status }}</UIBadge>
        </template>
      </UIGridCell>
    </UIGridRow>
  </UIGrid>
</template>
