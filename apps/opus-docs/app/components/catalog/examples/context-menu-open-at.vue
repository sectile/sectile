<script setup lang="ts">
import Example from "../sources/context-menu-open-at.vue";
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example />
  </PlaygroundExample>
</template>
