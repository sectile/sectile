<script setup lang="ts">
import Example from "../sources/tags-input-paste.vue";
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example />
  </PlaygroundExample>
</template>
