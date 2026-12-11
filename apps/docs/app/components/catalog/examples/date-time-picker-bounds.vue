<script setup lang="ts">
import { ref } from 'vue'
import Example, { units } from '../sources/date-time-picker-bounds.vue'

const unit = ref<(typeof units)[number]['value'] | null>('minute')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalExampleControl v-slot="{ labelId }" label="시간 선택 단위">
        <UISelect v-model="unit" :options="units" size="sm" :aria-labelledby="labelId" />
      </InternalExampleControl>
    </template>
    <Example v-model:unit="unit" />
  </InternalExample>
</template>
