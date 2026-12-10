<script setup lang="ts">
import Example from "../sources/menu-submenu.vue";
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example />
  </PlaygroundExample>
</template>
