<script lang="ts">
export interface StudioClass {
  className: string
  instructor: string
}

export interface StudioSlot {
  id: string
  time: string
  classes: readonly (StudioClass | null)[]
}
</script>

<script setup lang="ts">
import { defineComponentHandlers } from '@sectile/opus'
import { computed, ref } from 'vue'

const { slots } = defineProps<{ slots: readonly StudioSlot[] }>()

const feedback = defineModel<string>('feedback', { default: '' })
const days = ['월', '화', '수', '목']

// Only the days with a class have cells to edit; the value of a cell is its instructor.
const cells = computed(() => slots.map(slot => slot.classes.flatMap((item, index) => item ? [{ id: `${slot.id}:${index}`, index, slot, item }] : [])))
const rows = computed(() => cells.value.map(row => row.map(cell => cell.id)))
const instructors = ref(Object.fromEntries(slots.flatMap(slot => slot.classes.flatMap((item, index) => item ? [[`${slot.id}:${index}`, item.instructor]] : []))))
const draft = ref('')

const gridHandlers = defineComponentHandlers('Grid', {
  editStart(id) {
    draft.value = instructors.value[id] ?? ''
    feedback.value = ''
  },
  editCommit(id) {
    instructors.value[id] = draft.value
    feedback.value = `담당 강사를 ${draft.value}님으로 바꿨습니다.`
  },
  editCancel() {
    feedback.value = '편집을 취소했습니다.'
  },
})
</script>

<template>
  <UIGrid :rows :default-highlighted-value="rows[0]?.[0]" label="수업 담당 강사" v-bind="gridHandlers">
    <UIGridRow v-for="(row, rowIndex) in cells" :key="slots[rowIndex]!.id">
      <UIGridCell v-for="cell in row" :key="cell.id" :value="cell.id" v-slot="state">
        <UIGridEditor
          v-if="state.highlighted && state.editMode === 'editing'" v-model="draft"
          :aria-label="`${days[cell.index]}요일 ${cell.slot.time} ${cell.item.className} 담당 강사`" placeholder="강사 이름"
        />
        <span class="slot" :style="{ visibility: state.highlighted && state.editMode === 'editing' ? 'hidden' : undefined }">
          <strong>{{ cell.slot.time }}</strong> {{ cell.item.className }}, {{ instructors[cell.id] || '강사 미정' }}
        </span>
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
