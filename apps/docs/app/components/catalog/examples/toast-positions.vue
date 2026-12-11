<script setup lang="ts">
import { ref } from 'vue'
import Example, { positions } from '../sources/toast-positions.vue'

const selected = ref<string | null>('bottom-end')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalExampleControl v-slot="{ labelId }" label="화면 위치">
        <UISelect v-model="selected" :options="positions" size="sm" :aria-labelledby="labelId" />
      </InternalExampleControl>
    </template>
    <Example v-model:selected="selected" />
  </InternalExample>
</template>
