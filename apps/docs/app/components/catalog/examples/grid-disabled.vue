<script setup lang="ts">
import { createInternalStudioSchedule } from '~/data/internal-subjects'
import Example from '../sources/grid-disabled.vue'

// The first four weekdays and the first four start times keep the example to what skipping shows.
const slots = createInternalStudioSchedule().slice(0, 4).map(slot => ({ ...slot, classes: slot.classes.slice(0, 4) }))
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example :slots />
  </InternalExample>
</template>
