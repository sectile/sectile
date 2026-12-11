<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/popover-portal.vue'

const portal = ref(true)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="portal" variant="outline" size="sm" label="페이지 포털 사용" />
    </template>
    <Example v-model:portal="portal" />
  </InternalExample>
</template>
