<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/toast-queue.vue'

const expand = ref(false)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="expand" variant="outline" size="sm" label="항상 펼치기" />
    </template>
    <Example v-model:expand="expand" />
  </InternalExample>
</template>
