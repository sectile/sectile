<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/date-range-picker-formatting.vue'

const showWeekday = ref(false)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="showWeekday" variant="outline" size="sm" label="요일 표시" />
    </template>
    <Example v-model:show-weekday="showWeekday" />
  </InternalExample>
</template>
