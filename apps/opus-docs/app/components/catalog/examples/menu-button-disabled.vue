<script setup lang="ts">
import Example from "../sources/menu-button-disabled.vue";
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example />
  </PlaygroundExample>
</template>
