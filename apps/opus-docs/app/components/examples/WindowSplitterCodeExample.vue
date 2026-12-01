<script setup lang="ts">
import WindowSplitterExample from "../catalog/window-splitter.vue";
</script>

<template>
  <WindowSplitterExample>
    <template #source="{ filename, code }">
      <PlaygroundCodeBlock
        :code="code"
        :language="filename === 'App.vue' ? 'vue' : 'typescript'"
        :label="`${filename} 소스`"
        gutter
      />
    </template>
  </WindowSplitterExample>
</template>
