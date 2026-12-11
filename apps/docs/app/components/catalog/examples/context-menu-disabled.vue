<script setup lang="ts">
import Example from '../sources/context-menu-disabled.vue'
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example />
  </InternalExample>
</template>
