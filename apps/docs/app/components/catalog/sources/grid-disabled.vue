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
        <span v-if="item" class="slot">
          <strong>{{ slot.time }}</strong>
          <span class="slot__name">{{ item.className }}</span>
          <UIBadge dot :tone="item.status === '예약 가능' ? 'success' : 'warning'">{{ item.status }}</UIBadge>
        </span>
      </UIGridCell>
    </UIGridRow>
  </UIGrid>
</template>

<style scoped>
.slot {
  display: flex;
  align-items: center;
  gap: var(--opus-space-xs);
  min-inline-size: 0;
}

.slot > :not(.slot__name) {
  flex: none;
  white-space: nowrap;
}

.slot__name {
  flex: 1 1 0;
  min-inline-size: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
