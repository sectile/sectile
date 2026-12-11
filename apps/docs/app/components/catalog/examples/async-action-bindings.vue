<script setup lang="ts">
import App from './async-action-bindings/App.vue'
import sources from './async-action-bindings/App.vue?example-files&raw'
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" :sources="sources">
    <App />
  </InternalExample>
</template>
