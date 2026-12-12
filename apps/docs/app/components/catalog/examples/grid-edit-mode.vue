<script setup lang="ts">
import { ref } from 'vue'
import { createInternalStudioSchedule } from '~/data/internal-subjects'
import Example from '../sources/grid-edit-mode.vue'

// Two start times and the first three weekdays keep the grid to a few editable cells.
const slots = createInternalStudioSchedule().slice(0, 2).map(slot => ({ ...slot, classes: slot.classes.slice(0, 3) }))
const feedback = ref('')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:feedback="feedback" :slots />
    <template #footer>
      <output>{{ feedback || '셀에서 F2나 Enter를 눌러 강사를 바꿔 보세요' }}</output>
    </template>
  </InternalExample>
</template>
