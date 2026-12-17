<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/app-provider-icons.vue'

const replaced = ref(false)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="replaced" label="아이콘 교체" size="sm" variant="outline" />
    </template>
    <Example :replaced />
  </InternalExample>
</template>
