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

// The ID of the chosen cell, `<slot id>:<weekday index>`, or null before a choice.
const selected = defineModel<string | null>('selected', { default: null })

const days = ['월', '화', '수', '목']
const rows = computed(() => slots.map(slot => days.map((_, index) => `${slot.id}:${index}`)))
</script>

<template>
  <UIGrid v-model="selected" :rows label="예약할 수업 고르기">
    <UIGridRow v-for="slot in slots" :key="slot.id">
      <UIGridCell
        v-for="(item, index) in slot.classes" :key="index" :value="`${slot.id}:${index}`"
        :aria-label="item ? `${days[index]}요일 ${slot.time} ${item.className}` : `${days[index]}요일 ${slot.time} 수업 없음`"
      >
        <span v-if="item" class="slot"><strong>{{ slot.time }}</strong> {{ item.className }}</span>
      </UIGridCell>
    </UIGridRow>
  </UIGrid>
</template>

<style scoped>
.slot {
  display: block;
  min-inline-size: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
