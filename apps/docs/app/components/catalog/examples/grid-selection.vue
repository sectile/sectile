<script setup lang="ts">
import { computed, ref } from 'vue'
import { createInternalStudioSchedule } from '~/data/internal-subjects'
import Example from '../sources/grid-selection.vue'

const slots = createInternalStudioSchedule().slice(0, 4).map(slot => ({ ...slot, classes: slot.classes.slice(0, 4) }))
const days = ['월', '화', '수', '목']
const selected = ref<string | null>(null)

const summary = computed(() => {
  if (selected.value === null) return '선택한 수업이 없습니다'
  const [slotID, index] = selected.value.split(':') as [string, string]
  const slot = slots.find(slot => slot.id === slotID)!
  const item = slot.classes[Number(index)]
  if (!item) return `${days[Number(index)]}요일 ${slot.time}에는 수업이 없습니다`
  return `${days[Number(index)]}요일 ${slot.time} ${item.className}, ${item.instructor} 강사, ${item.capacity - item.booked}자리 남음`
})
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:selected="selected" :slots />
    <template #footer>
      <output>{{ summary }}</output>
    </template>
  </InternalExample>
</template>
