<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/lightbox-motion.vue'

const viewTransition = ref(false)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="viewTransition" variant="outline" size="sm" label="View Transition" />
    </template>
    <Example :view-transition />
  </InternalExample>
</template>
