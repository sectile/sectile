<script setup lang="ts">
import App from "./app-provider/App.vue";
import sources from "./app-provider/App.vue?example-files&raw";
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" :sources="sources">
    <App />
  </PlaygroundExample>
</template>
