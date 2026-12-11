<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/dialog-portal.vue'

const usePortal = ref(true)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="usePortal" variant="outline" size="sm" label="페이지 포털 사용" />
    </template>
    <Example v-model:use-portal="usePortal" />
  </InternalExample>
</template>
