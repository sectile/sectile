<script setup lang="ts">
import { ref } from 'vue'
import { createInternalStudioSchedule } from '~/data/internal-subjects'
import Example from '../sources/grid-disabled.vue'

// The first four weekdays and the first four start times keep the example to what skipping shows.
const slots = createInternalStudioSchedule().slice(0, 4).map(slot => ({ ...slot, classes: slot.classes.slice(0, 4) }))
const days = ['월', '화', '수', '목']

const highlighted = ref<string | null>(null)
function describe(id: string | null) {
  if (id === null) return '방향키로 이동하면 빈 칸, 마감, 휴강한 수업을 건너뜁니다'
  const [slotID, index] = id.split(':') as [string, string]
  const slot = slots.find(candidate => candidate.id === slotID)!
  return `${days[Number(index)]}요일 ${slot.time} ${slot.classes[Number(index)]?.className}`
}
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:highlighted="highlighted" :slots />
    <template #footer>
      <output aria-live="polite">{{ describe(highlighted) }}</output>
    </template>
  </InternalExample>
</template>
