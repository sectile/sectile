<script setup lang="ts">
import { ref } from 'vue'
import Example, { durations } from '../sources/toast-persistent.vue'

const selected = ref<string | null>('short')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalExampleControl v-slot="{ labelId }" label="표시 시간">
        <UISelect v-model="selected" :options="durations" size="sm" :aria-labelledby="labelId" />
      </InternalExampleControl>
    </template>
    <Example v-model:selected="selected" />
  </InternalExample>
</template>
