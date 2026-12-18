<script setup lang="ts">
import Example from '../sources/tags-input-overflow.vue'
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example />
  </InternalExample>
</template>
