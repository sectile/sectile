<script setup lang="ts">
import { createInternalStudioSchedule } from '~/data/internal-subjects'
import Example from './sources/grid.vue'

const slots = createInternalStudioSchedule()
const classes = slots.flatMap(slot => slot.classes).filter(item => item !== null)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example :slots />
    <template #footer>
      <output>이번 주 수업 {{ classes.length }}개, 예약 가능 {{ classes.filter(item => item.status === '예약 가능').length }}개</output>
    </template>
  </InternalExample>
</template>
