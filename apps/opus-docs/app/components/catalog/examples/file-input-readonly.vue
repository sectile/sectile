<script setup lang="ts">
import Example from "../sources/file-input-readonly.vue";
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example />
  </PlaygroundExample>
</template>
